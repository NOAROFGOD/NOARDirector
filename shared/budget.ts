// Production budget is a logical USD-normalized unit (1 USD ~= 90,909 units).
// Every call is pre-reserved against the request-wide and per-model ceilings.

export const GPT_CAP = 1700
export const MUSE_CAP = 1000
export const DEEPSEEK_CAP = 4500
export const MAX_NEURONS = GPT_CAP + MUSE_CAP + DEEPSEEK_CAP
export const STORY_BUDGET = MAX_NEURONS
export const QUESTION_BUDGET = 400
export const GENERATE_BUDGET = STORY_BUDGET - QUESTION_BUDGET
export const BOOST_STORY_BUDGET = GENERATE_BUDGET

/** Normalized cost units per 1M tokens [input, output], based on published USD rates. */
export const RATES: Record<string, [number, number]> = {
  '@cf/openai/gpt-oss-20b': [18182, 27273],
  'meta/muse-ember-1.1': [6364, 31818],
  '@cf/deepseek-ai/deepseek-v4.1-flash-1214': [27273, 109091],
  // Backward-compatible accounting for projects or deployments still using the previous IDs.
  '@cf/deepseek-ai/deepseek-v4.1-flash-1017': [27273, 109091],
  '@cf/zai-org/glm-5.3': [127273, 400000],
}

const EFFORT: Record<string, string> = {
  '@cf/openai/gpt-oss-20b': 'high',
  '@cf/deepseek-ai/deepseek-v4.1-flash-1214': 'low',
  '@cf/deepseek-ai/deepseek-v4.1-flash-1017': 'low',
  '@cf/zai-org/glm-5.3': 'low',
}
const MODEL_CAPS: Record<string, number> = {
  '@cf/openai/gpt-oss-20b': GPT_CAP,
  'meta/muse-ember-1.1': MUSE_CAP,
  '@cf/deepseek-ai/deepseek-v4.1-flash-1214': DEEPSEEK_CAP,
  '@cf/deepseek-ai/deepseek-v4.1-flash-1017': DEEPSEEK_CAP,
  '@cf/zai-org/glm-5.3': 2000,
}
const rate = (model: string) => RATES[model] ?? [127273, 400000] as [number, number]

/** Conservative token estimate for Thai/English mixed prompts. */
export const estimateTokens = (chars: number) => Math.ceil(chars * 0.75) + 16

export function contentChars(value: unknown): number {
  if (typeof value === 'string') return value.length
  if (Array.isArray(value)) return value.reduce((sum, item: any) => sum + (typeof item?.content === 'string' ? item.content.length : JSON.stringify(item ?? '').length) + 8, 0)
  if (value && typeof value === 'object') return JSON.stringify(value).length
  return 0
}

export const messagesChars = (messages: { content: string }[]) => contentChars(messages)
export const requestChars = (input: any) => contentChars(input?.messages ?? input?.input ?? input?.prompt ?? '') + (input?.response_format ? JSON.stringify(input.response_format).length : 0)

export const neurons = (model: string, inTokens: number, outTokens: number) => {
  const [i, o] = rate(model)
  return (inTokens * i + outTokens * o) / 1e6
}

export function allot(model: string, budget: number, inputChars: number, cap: number, minOut = 1) {
  const [i, o] = rate(model)
  const inCost = (estimateTokens(inputChars) * i) / 1e6
  const out = Math.floor(((budget - inCost) * 1e6) / o)
  const tokens = Math.min(cap, out)
  return tokens >= minOut ? tokens : 0
}

/** Workers AI usage differs slightly between Chat Completions and Responses API. */
export function readUsage(result: unknown): { in: number; out: number } | null {
  const u = (result as any)?.usage
  if (!u || typeof u !== 'object') return null
  const i = Number(u.prompt_tokens ?? u.input_tokens)
  const o = Number(u.completion_tokens ?? u.output_tokens)
  return Number.isFinite(i) && Number.isFinite(o) ? { in: i, out: o } : null
}

export class Budget {
  spent = 0
  steps: { model: string; neurons: number; measured: boolean }[] = []
  constructor(public total: number) {}
  get left() { return Math.max(0, this.total - this.spent) }
  record(model: string, inputChars: number, result: unknown, output: string, maxTokens: number) {
    const u = readUsage(result)
    const cost = u
      ? neurons(model, u.in, u.out)
      : neurons(model, estimateTokens(inputChars), Math.min(maxTokens, estimateTokens(output.length)))
    const n = Math.round(cost * 10) / 10
    this.spent += n
    this.steps.push({ model, neurons: n, measured: !!u })
    return n
  }
  summary() { return { budget: this.total, spent: Math.round(this.spent * 10) / 10, steps: this.steps } }
}

type Ai = { run(model: string, input: unknown): Promise<unknown> }

/** Hard request-wide + per-model budget guard. Supports Chat Completions and Responses input. */
export function capAi(ai: Ai, cap: number) {
  let used = 0
  const perModel: Record<string, number> = {}
  return {
    get used() { return used },
    async run(model: string, input: any): Promise<unknown> {
      const [i, o] = rate(model)
      const chars = requestChars(input)
      const inCost = (estimateTokens(chars) * i) / 1e6
      const want = Number(input.max_output_tokens ?? input.max_completion_tokens ?? input.max_tokens)
      const own = MODEL_CAPS[model] ?? DEEPSEEK_CAP
      const spentOwn = perModel[model] ?? 0
      const fit = Math.floor(((Math.min(cap - used, own - spentOwn) - inCost) * 1e6) / o)
      const max = Math.min(want, fit)
      if (!(max >= Math.min(want, 64))) throw new Error('neuron_cap')
      const reserved = inCost + (max * o) / 1e6
      used += reserved
      perModel[model] = spentOwn + reserved
      const payload = { ...input }
      if (Object.prototype.hasOwnProperty.call(input, 'input')) {
        payload.max_output_tokens = max
        payload.reasoning = { ...(input.reasoning ?? {}), effort: input.reasoning?.effort ?? 'high' }
        delete payload.max_tokens
        delete payload.max_completion_tokens
      } else {
        payload.max_tokens = max
        payload.max_completion_tokens = max
        // ผู้เรียกกำหนดระดับ reasoning เองได้ (เช่น บทใช้ low เพื่อไม่ให้ reasoning กินโทเคนจนไม่เหลือให้เขียนบท)
        const effort = input.reasoning_effort ?? EFFORT[model]
        if (effort) payload.reasoning_effort = effort
      }
      const settle = (result: unknown) => {
        const u = readUsage(result)
        if (!u) return
        const diff = neurons(model, u.in, u.out) - reserved
        used += diff
        perModel[model] += diff
      }
      let result: unknown
      try { result = await ai.run(model, payload) }
      catch (e) { used -= reserved; perModel[model] -= reserved; throw e }
      if (!(result instanceof ReadableStream)) { settle(result); return result }
      const dec = new TextDecoder()
      let tail = ''
      const scan = (line: string) => {
        try { settle(JSON.parse(line.replace(/^data:\s*/, ''))) } catch { /* not a usage frame */ }
      }
      return result.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
        transform(chunk, c) {
          const lines = (tail + dec.decode(chunk, { stream: true })).split('\n')
          tail = lines.pop()!
          for (const line of lines) if (line.includes('"usage"')) scan(line)
          c.enqueue(chunk)
        },
        flush() { if (tail.includes('"usage"')) scan(tail) },
      }))
    },
  }
}
