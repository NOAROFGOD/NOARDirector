// ทดสอบเพดานงบและการสลับตัวสำรอง โดยใช้ AI จำลอง (ไม่เสีย Neurons): npx tsx scripts/test-models.ts
import { Budget, allot, capAi, messagesChars, neurons, RATES } from '../shared/budget'
import { ASSISTANT_MODEL as DS, HEAD_MODEL as GLM, LIGHT_MODEL, MODEL } from '../shared/director'

let failed = 0
const ok = (c: boolean, m: string) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) failed++ }
const msgs = [{ role: 'user', content: 'ก'.repeat(600) }]
const calls: any[] = []
const fake = (broken: string[] = []) => ({
  async run(model: string, input: any) {
    calls.push({ model, input })
    if (broken.includes(model)) throw new Error('requires Workers Paid')
    // กรณีแย่สุด: ใช้ output เต็ม max_tokens
    return { response: '{}', usage: { prompt_tokens: 466, completion_tokens: input.max_tokens } }
  },
})
for (const m of [DS, GLM, MODEL, LIGHT_MODEL]) ok(!!RATES[m], `มีราคา ${m}`)

let c = capAi(fake(), 930)
await c.run(GLM, { messages: msgs, max_tokens: 600 })
ok(calls.at(-1).input.reasoning_effort === 'low', 'GLM-5.3 ใช้ reasoning_effort low')
await c.run(DS, { messages: msgs, max_tokens: 2000 })
ok(calls.at(-1).input.reasoning_effort === 'none', 'DeepSeek ปิดการคิด')
for (let i = 0; i < 20; i++) { try { await c.run(DS, { messages: msgs, max_tokens: 2000 }) } catch { break } }
ok(c.used <= 930, `เรียกซ้ำจนเต็ม ใช้ ${c.used.toFixed(1)} ≤ 930`)

c = capAi(fake([DS]), 930)
const r: any = await c.run(DS, { messages: msgs, max_tokens: 1000 })
ok(r.noar_model === LIGHT_MODEL && !calls.at(-1).input.reasoning_effort, 'DeepSeek ล้ม → ใช้ GLM-4.7 Flash')
ok(Math.abs(c.used - neurons(LIGHT_MODEL, 466, 1000)) < 0.01, `คิดเฉพาะค่าตัวสำรอง (${c.used.toFixed(1)})`)
const b = new Budget(930)
b.record(DS, messagesChars(msgs), r, '{}', 1000)
ok(b.steps[0].model === LIGHT_MODEL, 'รายงานบันทึกชื่อตัวที่ทำงานจริง')

c = capAi(fake([GLM]), 930)
await c.run(GLM, { messages: msgs, max_tokens: 600 }).then(() => ok(false, 'GLM ต้อง error'), () => ok(c.used === 0, 'GLM ล้ม → คืนงบ ให้ Gemma คิดแทน'))

const head = allot(GLM, 300, 700, 600, 350)
ok(head >= 350 && neurons(GLM, 541, head) <= 300, `GLM-5.3 ได้ output ${head} token ในเพดาน 300`)
process.exit(failed ? 1 : 0)
