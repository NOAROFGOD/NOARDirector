// Logical allocation ceiling only. Actual limits are imposed by the selected AI provider/model.
// ราคา: https://developers.cloudflare.com/workers-ai/platform/pricing/ (ธ.ค. 2026)
// หลักการ: ก่อนเรียกโมเดลทุกครั้ง ประเมิน input แบบเผื่อสูง (1 ตัวอักษร ≈ 1.1 token) แล้วตั้ง max_tokens
// ให้ "กรณีแย่ที่สุด" ยังไม่เกินงบที่เหลือ จึงรับประกันเพดานได้โดยไม่ต้องรู้ผลล่วงหน้า

export const MAX_NEURONS = 1000 // เพดานแข็งต่อ 1 เรื่อง (บท + ภาพ + ตรวจ/แก้) ทุกขั้นคำนวณ max_tokens จากงบที่เหลือผ่าน allot()
export const STORY_BUDGET = MAX_NEURONS
export const QUESTION_BUDGET = STORY_BUDGET // ขั้นถามรายละเอียดใช้เพดานเดียวกัน ไม่กันงบแยกจากงานสร้าง
export const GENERATE_BUDGET = STORY_BUDGET
export const BOOST_STORY_BUDGET = STORY_BUDGET

/** Neurons ต่อ 1 ล้าน token [input, output] */
export const RATES: Record<string, [number, number]> = {
  '@cf/google/gemma-4-26b-a4b-it': [9091, 27273],
  '@cf/zai-org/glm-4.7-flash': [5500, 36400],
}
const FALLBACK_RATE: [number, number] = [10000, 40000] // โมเดลที่ไม่รู้ราคา: คิดแพงไว้ก่อน

const rate = (model: string) => RATES[model] ?? FALLBACK_RATE

/** ประเมิน token ของข้อความแบบเผื่อสูง (ภาษาไทยจริงใช้น้อยกว่านี้มาก) */
export const estimateTokens = (chars: number) => Math.ceil(chars * 1.1) + 16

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
  summary() {
    return { budget: this.total, spent: Math.round(this.spent * 10) / 10, steps: this.steps }
  }
}
