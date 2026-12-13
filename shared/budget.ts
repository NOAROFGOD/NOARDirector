// Logical allocation ceiling only. Actual limits are imposed by the selected AI provider/model.
// ราคา: https://developers.cloudflare.com/workers-ai/platform/pricing/ (ธ.ค. 2026)
// หลักการ: ก่อนเรียกโมเดลทุกครั้ง ประเมิน input แบบเผื่อสูง (1 ตัวอักษร ≈ 1.1 token) แล้วตั้ง max_tokens
// ให้ "กรณีแย่ที่สุด" ยังไม่เกินงบที่เหลือ จึงรับประกันเพดานได้โดยไม่ต้องรู้ผลล่วงหน้า

export const MAX_NEURONS = 1000 // เพดานแข็งต่อ 1 เรื่อง (บท + ภาพ + ตรวจ/แก้) ทุกขั้นคำนวณ max_tokens จากงบที่เหลือผ่าน allot()
export const STORY_BUDGET = MAX_NEURONS
export const QUESTION_BUDGET = 70 // ขั้นถามรายละเอียด หักออกจากเพดานเรื่อง (ถาม + สร้าง ≤ MAX_NEURONS)
export const GENERATE_BUDGET = STORY_BUDGET - QUESTION_BUDGET
export const BOOST_STORY_BUDGET = GENERATE_BUDGET

/** Neurons ต่อ 1 ล้าน token [input, output] */
export const RATES: Record<string, [number, number]> = {
  '@cf/google/gemma-4-26b-a4b-it': [9091, 27273],
  '@cf/zai-org/glm-4.7-flash': [5500, 36400],
  '@cf/deepseek-ai/deepseek-v4.1-flash-1017': [27273, 109091],
  '@cf/zai-org/glm-5.3': [127273, 400000],
}

/** ระดับการคิดของโมเดลที่ตั้งได้: GLM-5.3 ปิดการคิดไม่ได้ จึงใช้ต่ำสุด */
const EFFORT: Record<string, string> = {
  '@cf/deepseek-ai/deepseek-v4.1-flash-1017': 'none',
  '@cf/zai-org/glm-5.3': 'low',
}
/** เรียกไม่ได้ (เช่น บัญชีไม่ใช่ Workers Paid) → ใช้ตัวสำรอง */
const FALLBACK_MODEL: Record<string, string> = {
  '@cf/deepseek-ai/deepseek-v4.1-flash-1017': '@cf/zai-org/glm-4.7-flash',
}
const FALLBACK_RATE: [number, number] = [10000, 40000] // โมเดลที่ไม่รู้ราคา: คิดแพงไว้ก่อน

const rate = (model: string) => RATES[model] ?? FALLBACK_RATE

/** ประเมิน token ของข้อความแบบเผื่อ: สมมติ ≤ 0.75 token ต่อตัวอักษร (ไทยปนอังกฤษ) ค่าจริงจาก usage จะแทนที่หลังเรียก */
export const estimateTokens = (chars: number) => Math.ceil(chars * 0.75) + 16

export const messagesChars = (messages: { content: string }[]) =>
  messages.reduce((a, m) => a + m.content.length + 8, 0)

export const neurons = (model: string, inTokens: number, outTokens: number) => {
  const [i, o] = rate(model)
  return (inTokens * i + outTokens * o) / 1e6
}

/**
 * คำนวณ max_tokens สูงสุดที่ใช้ได้ภายในงบ
 * คืน 0 ถ้างบไม่พอแม้แต่ minOut (ผู้เรียกต้องข้ามขั้นนั้น)
 */
export function allot(model: string, budget: number, inputChars: number, cap: number, minOut = 1) {
  const [i, o] = rate(model)
  const inCost = (estimateTokens(inputChars) * i) / 1e6
  const out = Math.floor(((budget - inCost) * 1e6) / o)
  const tokens = Math.min(cap, out)
  return tokens >= minOut ? tokens : 0
}

/** อ่าน usage จริงจากผลของ Workers AI (ถ้ามี) */
export function readUsage(result: unknown): { in: number; out: number } | null {
  const u = (result as any)?.usage
  if (!u || typeof u !== 'object') return null
  const i = Number(u.prompt_tokens ?? u.input_tokens)
  const o = Number(u.completion_tokens ?? u.output_tokens)
  return Number.isFinite(i) && Number.isFinite(o) ? { in: i, out: o } : null
}

/** ตัวนับงบของหนึ่งคำขอ */
export class Budget {
  spent = 0
  steps: { model: string; neurons: number; measured: boolean }[] = []
  constructor(public total: number) {}
  get left() { return Math.max(0, this.total - this.spent) }
  /** บันทึกค่าใช้จ่าย: ใช้ usage จริงถ้ามี ไม่งั้นใช้ค่าประเมิน (input เผื่อสูง + output ตามความยาวข้อความที่ได้) */
  record(requested: string, inputChars: number, result: unknown, output: string, maxTokens: number) {
    const model: string = (result as any)?.noar_model ?? requested // ตัวที่ทำงานจริง (กรณีใช้ตัวสำรอง)
    const u = readUsage(result)
    const cost = u
      ? neurons(model, u.in, u.out)
      : neurons(model, estimateTokens(inputChars), Math.min(maxTokens, estimateTokens(output.length)))
    const n = Math.round(cost * 10) / 10
    this.spent += n
    this.steps.push({ model, neurons: n, measured: !!u })
    return n
  }
  summary() {
    return { budget: this.total, spent: Math.round(this.spent * 10) / 10, steps: this.steps }
  }
}

type Ai = { run(model: string, input: unknown): Promise<unknown> }

/**
 * ด่านเพดานแข็ง: ครอบ env.AI ของหนึ่งคำขอ ทุกการเรียกต้องผ่านที่นี่
 * ก่อนเรียก = จองกรณีแย่สุด (input ประเมิน + max_tokens เต็ม) และลด max_tokens ให้พอดีงบที่เหลือ
 * หลังเรียก = แทนด้วย usage จริง; ถ้าล้ม/หมดเวลา/ไม่มี usage ยังคงยอดจองไว้
 */
export function capAi(ai: Ai, cap: number) {
  let used = 0
  return {
    get used() { return used },
    async run(model: string, input: any): Promise<unknown> {
      const [i, o] = rate(model)
      const chars = messagesChars(input.messages) + (input.response_format ? JSON.stringify(input.response_format).length : 0)
      const inCost = (estimateTokens(chars) * i) / 1e6
      const want = Number(input.max_completion_tokens ?? input.max_tokens)
      const fit = Math.floor(((cap - used - inCost) * 1e6) / o)
      const max = Math.min(want, fit)
      if (!(max >= Math.min(want, 64))) throw new Error('neuron_cap')
      const reserved = inCost + (max * o) / 1e6
      used += reserved
      const payload = { ...input, max_tokens: max, max_completion_tokens: max, ...(EFFORT[model] ? { reasoning_effort: EFFORT[model] } : {}) }
      let ran = model
      const settle = (result: unknown) => {
        const u = readUsage(result)
        if (u) used += neurons(ran, u.in, u.out) - reserved
      }
      let result: unknown
      try { result = await ai.run(model, payload) }
      catch (e) {
        // โมเดลพรีเมียมที่ตอบ error (ไม่ใช่หมดเวลา) ถือว่าไม่ถูกคิดเงิน → คืนยอดจอง ไม่ให้กินงบเรื่อง
        if (EFFORT[model]) used -= reserved
        const backup = FALLBACK_MODEL[model]
        if (!backup) throw e
        console.warn(`${model} เรียกไม่สำเร็จ ใช้ ${backup} แทน`, e)
        const [bi, bo] = rate(backup)
        const backupIn = (estimateTokens(chars) * bi) / 1e6
        const backupMax = Math.min(want, Math.floor(((cap - used - backupIn) * 1e6) / bo))
        if (!(backupMax >= Math.min(want, 64))) throw e
        used += backupIn + (backupMax * bo) / 1e6
        ran = backup
        const { reasoning_effort: _drop, ...rest } = payload as any
        const r: any = await ai.run(backup, { ...rest, max_tokens: backupMax, max_completion_tokens: backupMax })
        const u = readUsage(r)
        if (u) used += neurons(backup, u.in, u.out) - (backupIn + (backupMax * bo) / 1e6)
        return r && typeof r === 'object' && !(r instanceof ReadableStream) ? { ...r, noar_model: backup } : r
      }
      if (!(result instanceof ReadableStream)) { settle(result); return result }
      const dec = new TextDecoder()
      let tail = ''
      const scan = (line: string) => {
        try { settle(JSON.parse(line.replace(/^data:\s*/, ''))) } catch { /* ไม่ใช่บรรทัด JSON */ }
      }
      return result.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
        transform(chunk, c) {
          const lines = (tail + dec.decode(chunk, { stream: true })).split('\n')
          tail = lines.pop()!
          for (const l of lines) if (l.includes('"usage"')) scan(l)
          c.enqueue(chunk)
        },
        flush() { if (tail.includes('"usage"')) scan(tail) },
      }))
    },
  }
}
