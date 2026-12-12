// ทดสอบ 2 โหมด (AI CREATOR / USER SCRIPT) + ขั้นถามรายละเอียด + งบ Neurons ด้วย AI จำลอง: npx tsx scripts/test-modes.ts
import { assets } from './mock-assets'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { onRequestPost as login } from '../functions/api/login'
import { onRequestPost as generate } from '../functions/api/generate'
import { onRequestPost as questions } from '../functions/api/questions'
import { onRequestPut } from '../functions/api/projects/[id]'
import {
  ASSISTANT_MODEL, DEFAULT_QUESTIONS, MODEL, SEG_SOFT_MAX, USER_MAX_SHOTS, answersToBrief, assertScriptIntact,
  buildProduction, chunkText, normalizeQuestions, parseRequest, splitScript,
} from '../shared/director'
import { Budget, GENERATE_BUDGET, QUESTION_BUDGET, STORY_BUDGET, allot, neurons } from '../shared/budget'

// ── งบ ──
assert.equal(QUESTION_BUDGET + GENERATE_BUDGET, STORY_BUDGET)
assert.equal(STORY_BUDGET, 1000)
const mx = allot(MODEL, 500, 10_000, 99_999)
assert.ok(neurons(MODEL, Math.ceil(10_000 * 1.1) + 16, mx) <= 500.01) // กรณีแย่สุดยังไม่เกินงบ
assert.equal(allot(MODEL, 5, 10_000, 9000, 100), 0) // งบไม่พอ → ข้ามขั้น
const b = new Budget(100)
b.record(MODEL, 0, { usage: { prompt_tokens: 1000, completion_tokens: 1000 } }, '', 1000)
assert.equal(b.spent, 36.4) // 9.091 + 27.273 → ปัด
assert.equal(b.steps[0].measured, true)

// ── ตัดบทผู้ใช้ ──
const long = 'แล้วเขาก็เดินต่อไปเรื่อยๆ จนถึงริมแม่น้ำ ที่นั่นมีเรือลำเล็กจอดอยู่ลำหนึ่ง เขามองไปรอบๆ ไม่เห็นใครเลย จึงตัดสินใจก้าวขึ้นเรือ แล้วพายออกไปกลางแม่น้ำในคืนที่มืดสนิท'
const parts = chunkText(long)
assert.ok(parts.length > 1 && parts.every((p) => p.length <= SEG_SOFT_MAX))
assert.equal(parts.join('').replace(/\s/g, ''), long.replace(/\s/g, '')) // ไม่หายสักตัว
const noSpace = 'ก'.repeat(10) + 'กาลครั้งหนึ่งนานมาแล้วมีเด็กชายคนหนึ่งอาศัยอยู่ในหมู่บ้านเล็กๆริมป่าใหญ่ทุกวันเขาจะออกไปเก็บฟืนกับคุณยายและฟังนิทานก่อนนอน'
assert.equal(chunkText(noSpace).join(''), noSpace)

const script = `# ฉากที่ 1 หมู่บ้านยามค่ำ
ผู้บรรยาย: คืนนั้นดวงจันทร์หายไปจากฟ้า
ต้น: ยาย! ดวงจันทร์ไปไหนแล้วครับ
(ยายลูบหัวต้นเบาๆ)
ยาย: (ยิ้ม) ใจเย็นๆ หลานรัก พรุ่งนี้มันก็กลับมา
เวลา 10:30 ทุกคนในหมู่บ้านออกมามองฟ้า

ฉาก 2
ต้น: ผมจะไปตามหาดวงจันทร์เอง!
${long}`
const segs = splitScript(script)
assert.equal(segs[0].who, undefined) // "ผู้บรรยาย:" = บทบรรยาย
assert.equal(segs[0].say, 'คืนนั้นดวงจันทร์หายไปจากฟ้า')
assert.equal(segs[0].sceneHint, 'ฉากที่ 1 หมู่บ้านยามค่ำ')
assert.equal(segs[1].who, 'ต้น')
assert.equal(segs[2].who, 'ยาย')
assert.equal(segs[2].note, 'ยิ้ม') // คำกำกับไม่ถูกนับเป็นบทพูด
assert.equal(segs[2].say, 'ใจเย็นๆ หลานรัก พรุ่งนี้มันก็กลับมา')
assert.equal(segs[3].who, undefined) // "เวลา 10:30" ไม่ใช่ชื่อคน
assert.equal(segs[3].say, 'เวลา 10:30 ทุกคนในหมู่บ้านออกมามองฟ้า')
assert.equal(segs[4].sceneHint, 'ฉาก 2')
assert.ok(segs.length >= 7)

// บทยาวมาก: รวมช่วงให้ไม่เกินเพดาน หรือแจ้งก่อนเสีย Neurons
const many = Array.from({ length: 80 }, (_, i) => `ต้น: ประโยคที่ ${i + 1} ของเรื่องนี้`).join('\n')
assert.ok(splitScript(many).length <= USER_MAX_SHOTS)
const ping = Array.from({ length: 70 }, (_, i) => `${i % 2 ? 'ต้น' : 'ยาย'}: สวัสดี`).join('\n')
assert.throws(() => splitScript(ping), /ยาวเกินไป/)
assert.throws(() => parseRequest({ source: 'user', script: 'สั้นไป' }), /บทต้องยาว/)

// ── คำถาม ──
assert.equal(normalizeQuestions({ questions: [] }).length, 0) // ข้อมูลพอ = ไม่ถาม
assert.equal(normalizeQuestions({ questions: [{ q: 'ข้อเดียว', options: [] }] }).length, 1) // ถามเท่าที่จำเป็น ไม่เติมให้ครบ
const qs = normalizeQuestions({ questions: [{ q: 'ใครเป็นตัวเอก', options: ['เด็ก', 'เด็ก', 'ยาย'] }, { q: 'จบแบบไหน', options: ['หักมุม'] }] })
assert.deepEqual(qs[0].options, ['เด็ก', 'ยาย'])
assert.equal(answersToBrief(qs, ['เด็ก', '']), 'ใครเป็นตัวเอก: เด็ก')

// ── Backend จำลอง ──
const sql = new DatabaseSync(':memory:')
const stmt = (q: string, v: any[] = []): any => ({
  bind: (...a: any[]) => stmt(q, a),
  run: async () => sql.prepare(q).run(...v),
  first: async () => sql.prepare(q).get(...v) ?? null,
  all: async () => ({ results: sql.prepare(q).all(...v) }),
})
const calls: { model: string; input: any }[] = []
let creatorReply: (input: any) => string = () => '{}'
let visualReply: (input: any) => string = (input) => {
  const prompt = input.messages[1].content
  const m = prompt.match(/จัดภาพช็อต (\d+)-(\d+)/)
  const from = Number(m?.[1] ?? 1), to = Number(m?.[2] ?? 1)
  return JSON.stringify({ shots: Array.from({ length: to - from + 1 }, (_, i) => {
    const n = from + i
    return { n, bg: Math.floor((n - 1) / 2) % 2 ? 'river_night' : 'village_night', items: ['boy'], view: ['wide','mid','close','face'][n % 4], cam: ['still','push','pull','left','right','drift'][n % 6], mood: 'wonder', move: 'none', key: 'ดวงจันทร์', intent: `ภาพ ${n}` }
  }) })
}
let assistantReply: (input: any) => string = () => '{}'
let questionReply = '{"questions":[{"q":"ตัวเอกเป็นใคร","options":["เด็ก","ผู้ใหญ่"]},{"q":"จบแบบไหน","options":["หักมุม","ซึ้ง"]}]}'
const env: any = {
  ASSETS: assets,
  ADMIN_KEY: 'k', DB: { prepare: stmt },
  AI: {
    run: async (model: string, input: any) => {
      calls.push({ model, input })
      const max = input.max_tokens
      assert.ok(max > 0)
      if (input.response_format?.json_schema?.name === 'questions')
        return { choices: [{ message: { content: questionReply } }], usage: { prompt_tokens: 300, completion_tokens: 120 } }
      if (model === MODEL) {
        const body = input.response_format?.json_schema?.name === 'visual' ? visualReply(input) : creatorReply(input)
        const sse = body.match(/[\s\S]{1,80}/g)!.map((c) => `data: ${JSON.stringify({ choices: [{ delta: { content: c } }] })}\n\n`).join('')
          + `data: ${JSON.stringify({ usage: { prompt_tokens: 4000, completion_tokens: 3000 } })}\n\ndata: [DONE]\n\n`
        return new Response(sse).body
      }
      return { choices: [{ message: { content: assistantReply(input) } }] } // ไม่มี usage → ระบบประเมินเอง
    },
  },
}
const signIn = await login({ env, request: new Request('http://x/api/login', { method: 'POST', body: '{"key":"k"}' }) } as any)
const cookie = signIn.headers.get('set-cookie')!.split(';')[0]
const post = (fn: any, path: string, body: unknown) =>
  fn({ env, params: {}, waitUntil: () => {}, request: new Request(`http://x${path}`, { method: 'POST', headers: { cookie }, body: JSON.stringify(body) }) } as any)
const gen = async (body: unknown) => {
  const res = await post(generate, '/api/generate', body)
  if (res.status !== 200) return { status: res.status, body: await res.json() }
  return JSON.parse((await res.text()).trim().split('\n').at(-1)!)
}

// ขั้นถาม: GLM ผู้ช่วย ไม่เกินงบ 60
const qr = await (await post(questions, '/api/questions', { topic: 'ถ้าดวงจันทร์หายไป', genre: 'whatif' })).json()
assert.equal(calls.at(-1)!.model, ASSISTANT_MODEL)
assert.equal(qr.fallback, false)
assert.equal(qr.questions[0].q, 'ตัวเอกเป็นใคร')
assert.ok(qr.neurons.spent <= QUESTION_BUDGET)
questionReply = 'พัง'
assert.equal((await (await post(questions, '/api/questions', { topic: 'ถ้าดวงจันทร์หายไป', genre: 'whatif' })).json()).fallback, true)

// USER SCRIPT: AI จัดภาพ + พยายามแอบแก้บท → บทต้องเหมือนเดิมทุกตัวอักษร
calls.length = 0
creatorReply = (input) => {
  const { segments } = JSON.parse(input.messages[1].content)
  assert.ok(!input.messages[0].content.includes('"say"')) // ไม่ขอให้ส่งบทกลับ
  return JSON.stringify({
    title: 'ตามหาดวงจันทร์', tone: 'ผจญภัย', caption: 'เด็กคนหนึ่งออกตามหาดวงจันทร์', hashtags: ['#นิทาน'],
    characters: [{ name: 'ต้น', model: 'boy', role: 'เด็กช่างสงสัย' }], // ไม่จับคู่ "ยาย" → ระบบต้องจัดให้เอง
    shots: segments.map((s: any) => ({ n: s.n, scene: s.sceneHint ?? 'ริมแม่น้ำ', bg: 'village_night', items: [], view: 'mid', cam: 'push', mood: 'wonder', intent: 'ภาพ', say: 'AI แอบแก้บท' })),
  })
}
assistantReply = (input) => {
  if (!input.messages[1].content.startsWith('[')) return '{}' // ขั้นประชุม
  const shots = JSON.parse(input.messages[1].content)
  return JSON.stringify({ shots: shots.map((s: any) => ({ n: s.n, view: 'close', cam: 'still', say: 'แก้บทอีก', speaker: 'narrator' })) })
}
const u = (await gen({ source: 'user', script, genre: 'legend', topic: '' })).done
assert.ok(u, 'สร้างโหมดบทผู้ใช้ไม่สำเร็จ')
assert.ok(calls.filter((c) => c.model === MODEL).length >= 2) // Gemma Creator + ผู้กำกับภาพหลายชุด
assert.equal(calls.at(-1)!.model, ASSISTANT_MODEL) // GLM ผู้ช่วยเมื่อพบปัญหาภาพ
const up = u.production
assert.equal(up.meta.source, 'user')
assert.deepEqual(up.timeline.map((t: any) => t.say), segs.map((s) => s.say))
assert.doesNotThrow(() => assertScriptIntact(script, up))
assert.equal(up.timeline[1].speaker, 'boy')
assert.notEqual(up.timeline[2].speaker, 'narrator') // ยายได้ตัวละครอัตโนมัติ
assert.ok(up.timeline[2].items.includes(up.timeline[2].speaker)) // คนพูดอยู่ในภาพ
assert.equal(up.timeline[2].action, 'ยิ้ม')
assert.equal(up.timeline[0].speaker, 'narrator')
assert.equal(up.characters.find((c: any) => c.model === 'boy').name, 'ต้น')
assert.equal(up.plan.title, 'ตามหาดวงจันทร์')
assert.equal(up.plan.hook, segs[0].say)
assert.equal(up.timeline[0].view, 'close') // GLM ปรับภาพได้
assert.ok(up.timeline.every((t: any) => !t.card)) // ไม่เพิ่มข้อความบนจอที่ไม่มีในบท
assert.ok(up.meta.duration >= 10 && up.meta.duration !== 120) // ความยาวตามบทจริง
assert.equal(up.timeline.at(-1).end, up.meta.duration)
assert.ok(up.meta.neurons.spent <= GENERATE_BUDGET)
assert.ok(up.meta.neurons.steps.length >= 3)
console.log(`USER SCRIPT: ${up.timeline.length} ช็อต ${up.meta.duration} วิ ใช้ ${up.meta.neurons.spent} Neurons`)

// บันทึกการแก้ไขซ้ำ (PUT) ไม่ทำให้ผู้พูด/ความยาว/ค่าใช้จ่ายหาย
const putRes = await onRequestPut({ env, params: { id: u.id }, waitUntil: () => {}, request: new Request(`http://x/api/projects/${u.id}`, { method: 'PUT', headers: { cookie }, body: JSON.stringify({ meta: up.meta, plan: up.plan }) }) } as any)
const saved = (await putRes.json()).production
assert.deepEqual(saved.timeline.map((t: any) => t.speaker), up.timeline.map((t: any) => t.speaker))
assert.equal(saved.meta.duration, up.meta.duration)
assert.deepEqual(saved.meta.neurons, up.meta.neurons)

// Gemma ตอบพัง: โหมดบทผู้ใช้ยังได้หนัง (ภาพค่าเริ่มต้น) บทครบ
creatorReply = () => '{"shots":[tru'
const broken = (await gen({ source: 'user', script, genre: 'legend' })).done
assert.ok(broken.warnings.some((w: string) => w.includes('ค่าเริ่มต้น')))
assert.doesNotThrow(() => assertScriptIntact(script, broken.production))

// บทยาวเกินเพดาน: ปฏิเสธก่อนเรียก AI (ไม่เสีย Neurons ไม่หักโควตา)
calls.length = 0
const rejected = await gen({ source: 'user', script: ping, genre: 'other' })
assert.equal(rejected.status, 400)
assert.equal(calls.length, 0)

// AI CREATOR: Gemma เขียนบทเอง (ผู้บรรยายคนเดียว 120 วินาที) พร้อมคำตอบจากขั้นถาม
calls.length = 0
const says = Array.from({ length: 28 }, (_, i) => `บทช็อตที่ ${['หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด'][i % 7]} รอบ ${'ก'.repeat(i + 1)} เรื่องดวงจันทร์`)
creatorReply = (input) => {
  assert.ok(input.messages[1].content.includes('ตัวเอกเป็นใคร: เด็ก')) // คำตอบไปถึง Gemma
  return JSON.stringify({ title: 'ดวงจันทร์หาย', hook: 'ฟ้ามืด', tone: 'ลึกลับ', mode: 'story', ending: 'twist', caption: 'แคปชัน', hashtags: [], characters: [],
    shots: says.map((say) => ({ sec: 4, scene: 'ฉาก', bg: 'village_night', items: ['boy'], view: 'mid', cam: 'drift', mood: 'calm', speaker: 'boy', say, intent: 'ภาพ' })) })
}
assistantReply = () => '{"shots":[]}'
const a = (await gen({ topic: 'ถ้าดวงจันทร์หายไป', genre: 'whatif', brief: answersToBrief(qr.questions, ['เด็ก']) })).done
assert.ok(a, 'สร้างโหมด AI ไม่สำเร็จ')
assert.deepEqual(calls.map((c) => c.model).slice(0, 3), [ASSISTANT_MODEL, MODEL, ASSISTANT_MODEL]) // ประชุม → เขียน → ตรวจ
assert.equal(calls.at(-1)!.model, ASSISTANT_MODEL)
assert.equal(calls[1].input.stream, true) // calls[0] = ขั้นประชุม
assert.equal(a.production.meta.source, undefined) // โปรเจกต์ AI ใช้รูปแบบเดิม
assert.equal(a.production.meta.duration, 120)
assert.ok(a.production.timeline.every((t: any) => t.speaker === 'narrator'))
const total = a.production.meta.neurons.spent + QUESTION_BUDGET
assert.ok(total <= STORY_BUDGET, `เกินงบ ${total}`)
// เพดานกรณีแย่สุด (คิดจาก max_tokens ที่ส่งจริง + input เผื่อสูง) ต้องไม่เกินงบ
// เพดานต่อครั้ง: ที่ใช้ไปแล้ว + กรณีแย่สุดของครั้งนี้ (max_tokens ที่ส่งจริง + input เผื่อสูง) ต้องไม่เกินงบ
const steps = a.production.meta.neurons.steps
assert.equal(steps.length, calls.length)
let used = 0
let peak = 0
calls.forEach((c, i) => {
  const chars = c.input.messages.reduce((n: number, m: any) => n + m.content.length + 8, 0)
  peak = Math.max(peak, used + neurons(c.model, Math.ceil(chars * 1.1) + 16, c.input.max_tokens))
  used += steps[i].neurons
})
assert.ok(peak <= GENERATE_BUDGET + 1, `กรณีแย่สุดเกินงบ ${peak}`)
console.log(`AI CREATOR: ใช้ ${a.production.meta.neurons.spent} Neurons (จุดสูงสุดกรณีแย่สุด ${Math.round(peak)}/${GENERATE_BUDGET} + ถาม ≤${QUESTION_BUDGET})`)

// โปรเจกต์เก่า (ไม่มี source) ยังสร้าง Production ได้เหมือนเดิม
const legacy = buildProduction(a.production.plan, parseRequest({ topic: 'ทดสอบเก่า', genre: 'other' })).production
assert.equal(legacy.meta.duration, 120)
console.log('ผ่านทุกข้อ')
