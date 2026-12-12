// ทดสอบ Gemma (Creator) -> GLM (ผู้ช่วย) -> Validation -> บันทึก ด้วย AI จำลอง (ไม่เสีย Neurons): npx tsx scripts/test-director.ts
import { assets } from './mock-assets'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { onRequestPost as login } from '../functions/api/login'
import { onRequestPost } from '../functions/api/generate'
import { ASSISTANT_MODEL, MODEL, buildProduction, thaiNumber } from '../shared/director'

const sql = new DatabaseSync(':memory:')
const stmt = (q: string, v: any[] = []): any => ({
  bind: (...a: any[]) => stmt(q, a),
  run: async () => sql.prepare(q).run(...v),
  first: async () => sql.prepare(q).get(...v) ?? null,
  all: async () => ({ results: sql.prepare(q).all(...v) }),
})
const says = `คืนนี้ถ้าเงยหน้ามองฟ้าแล้วไม่เจอดวงจันทร์ จะเกิดอะไรขึ้น
นี่เป็นเรื่องสมมตินะ แต่หลักวิทยาศาสตร์ข้างในมีอยู่จริง
คืนแรกคนในหมู่บ้านแค่รู้สึกว่าฟ้ามืดกว่าที่เคยเป็นมา
แล้วดวงดาวนับไม่ถ้วนก็ค่อยๆ ชัดขึ้นเต็มท้องฟ้า
หลายคนคิดว่าสวยดี แต่เรื่องใหญ่กำลังเริ่มที่ชายทะเล
เพราะดวงจันทร์คือแรงหลักที่ดึงน้ำให้ขึ้นและลงทุกวัน
พอไม่มีแล้ว น้ำขึ้นน้ำลงก็เบาลงกว่าเดิมอย่างมาก
ชาวประมงที่รอจังหวะน้ำจึงเริ่มสับสนว่าต้องออกเรือเมื่อไร
ปูและหอยตามชายฝั่งที่พึ่งจังหวะน้ำก็เริ่มลำบาก
แต่ปัญหาที่น่ากลัวกว่านั้นยังซ่อนอยู่ใต้เท้าของเรา
นั่นคือแกนของโลก ที่ดวงจันทร์ช่วยประคองให้ค่อนข้างนิ่ง
เมื่อไม่มีผู้ช่วย แกนโลกอาจค่อยๆ แกว่งมากขึ้น
แต่ไม่ใช่ในคืนเดียว เรื่องนี้กินเวลายาวนานมหาศาล
ปรากฏว่าฤดูกาลที่เราคุ้นเคยอาจเปลี่ยนไปจนจำไม่ได้
บางแห่งที่เคยอบอุ่นอาจต้องเจอความหนาวที่ยาวนาน
บางแห่งที่เคยมีฝนชุ่มฉ่ำก็อาจแห้งแล้งลงเรื่อยๆ
ชาวนาจะต้องคิดใหม่ว่าควรหว่านข้าวกันตอนไหน
สัตว์กลางคืนที่ใช้แสงจันทร์นำทางก็ต้องปรับตัว
บางชนิดอาจรอด แต่บางชนิดอาจค่อยๆ หายไป
แล้วมนุษย์ล่ะ เราจะยอมแพ้ให้กับฟ้าที่มืดลงไหม
นักวิทยาศาสตร์คงเร่งวัดแกนโลกและทะเลอย่างไม่หยุด
ชุมชนต่างๆ ก็ต้องแบ่งความรู้และช่วยกันวางแผนใหม่
ข่าวดีคือการเปลี่ยนแปลงส่วนใหญ่ค่อยเป็นค่อยไป
เราจึงยังพอมีเวลาเรียนรู้และปรับวิถีชีวิตไปพร้อมกัน
แต่คืนที่เคยมีแสงนวลจะเหลือเพียงความทรงจำเท่านั้น
เด็กรุ่นหลังอาจรู้จักดวงจันทร์จากนิทานก่อนนอน
คืนนี้ก่อนนอนลองมองดวงจันทร์ให้นานขึ้นอีกนิดนะ
ถ้ามันหายไปจริง คุณจะคิดถึงอะไรมากที่สุด บอกหน่อย`.split('\n')
const bgs = ['village_night', 'river_night', 'space_dark', 'field_day', 'forest_night', 'village_evening', 'river_dawn']
const plan = {
  title: 'ถ้าคืนหนึ่งดวงจันทร์หายไป', mode: 'mix', ending: 'question', hook: 'ฟ้าคืนนี้ขาดอะไรไป', tone: 'ชวนคิด', caption: 'เรื่องสมมติที่อิงวิทยาศาสตร์', hashtags: ['#whatif'],
  characters: [{ model: 'boy', name: 'ต้น', role: 'เด็กช่างสงสัย' }],
  shots: says.map((say, i) => ({ n: i + 1, sec: 4, scene: `ฉาก ${Math.floor(i / 4) + 1}`, bg: bgs[Math.floor(i / 4)], items: i % 2 ? ['boy'] : [], view: 'mid', cam: 'drift', mood: 'wonder', speaker: 'narrator', say, intent: `ภาพช็อต ${i + 1}` })),
}
const direction = { shots: plan.shots.map((_, i) => ({ n: i + 1, view: ['wide', 'mid', 'close'][i % 3], cam: ['push', 'left', 'pull'][i % 3], say: 'ห้ามแก้บท', lighting: 'แสงดาวสีเย็น', atmosphere: 'เงียบสงัด' })) }
const called: string[] = []
let creator = JSON.stringify(plan), assistant: string | Error = JSON.stringify(direction)
const env: any = {
  ASSETS: assets,
  ADMIN_KEY: 'k', DB: { prepare: stmt },
  AI: {
    run: async (model: string, input: any) => {
      called.push(model)
      if (model === MODEL) {
        assert.equal(input.stream, true)
        const sse = creator.match(/[\s\S]{1,97}/g)!.map((c) => `data: ${JSON.stringify({ choices: [{ delta: { content: c } }] })}\n\n`).join('') + 'data: [DONE]\n\n'
        return new Response(sse).body
      }
      if (assistant instanceof Error) throw assistant
      return { choices: [{ message: { content: assistant } }] }
    },
  },
}
const signIn = await login({ env, request: new Request('http://x/api/login', { method: 'POST', body: '{"key":"k"}' }) } as any)
const cookie = signIn.headers.get('set-cookie')!.split(';')[0]
const run = async () => {
  const res = await onRequestPost({ env, params: {}, waitUntil: () => {}, request: new Request('http://x/api/generate', { method: 'POST', headers: { cookie }, body: JSON.stringify({ topic: 'ถ้าดวงจันทร์หายไป', genre: 'whatif' }) }) } as any)
  assert.equal(res.status, 200)
  return JSON.parse((await res.text()).trim().split('\n').at(-1)!)
}

const { done } = await run()
const p = done.production
// ประชุม → เขียนบท → ตรวจบท → จัดภาพ → ผู้ช่วยผู้กำกับ
assert.deepEqual(called, [ASSISTANT_MODEL, MODEL, ASSISTANT_MODEL, MODEL, ASSISTANT_MODEL])
assert.equal(done.saved, true)
assert.equal(p.timeline.length, 28)
assert.equal(p.timeline.at(-1).end, 120)
assert.deepEqual(p.timeline.map((t: any) => t.say), says) // ผู้ช่วย GLM แก้บทไม่ได้
assert.equal(p.meta.assistantModel, ASSISTANT_MODEL)
assert.equal(p.timeline[0].view, 'wide')
assert.equal(p.timeline[0].lighting, 'แสงดาวสีเย็น')
writeFileSync(process.env.OUT ?? 'production.sample.json', JSON.stringify(p))

assistant = new Error('capacity') // GLM ผู้ช่วยล่ม: ยังได้บทของ Gemma
const fallback = (await run()).done
assert.equal(fallback.production.timeline[0].view, 'mid')
assert.ok(fallback.warnings.some((w: string) => w.includes('ผู้ช่วยผู้กำกับ')))
assistant = 'not json'
assert.ok((await run()).done)
called.length = 0
creator = '{"shots":[tru' // บทเสีย: ไม่เรียก GLM
assert.ok((await run()).error)
assert.deepEqual(called, [ASSISTANT_MODEL, MODEL]) // บทเสีย: หยุดหลังขั้นเขียน

// ── ตัวตรวจตาม NOAR Core Directive ──
assert.equal(p.plan.mode, 'mix')
assert.equal(p.plan.ending, 'question')
assert.equal(p.timeline[3].intent, 'ภาพช็อต 4')
assert.equal(thaiNumber('2567'), 'สองพันห้าร้อยหกสิบเจ็ด')
assert.equal(thaiNumber('21'), 'ยี่สิบเอ็ด')
assert.equal(thaiNumber('1000000'), 'หนึ่งล้าน')
assert.equal(thaiNumber('110'), 'หนึ่งร้อยสิบ')
const req = { topic: 'ทดสอบ', genre: 'whatif' as const, voice: 'male' as const, music: 'auto', brand: '', brief: 'ข้อมูลผู้ใช้: ประชากร 66 ล้านคน' }
const withCards = structuredClone(plan) as any
withCards.shots[0].say = 'ดวงจันทร์อยู่ห่างโลกราวสามแสนแปดหมื่นสี่พันกิโลเมตร'
withCards.shots[0].cardTitle = 'ระยะทาง'
withCards.shots[0].cardLines = ['384,000 กม.', 'ไกล 999 เท่า'] // บรรทัดสองแต่งขึ้น ต้องถูกตัด
withCards.shots[1].cardTitle = 'คนไทย'
withCards.shots[1].cardLines = ['66 ล้านคน'] // มาจากข้อมูลผู้ใช้
withCards.shots[2].cardTitle = 'ปี 2099' // หัวการ์ดแต่งปีขึ้นเอง
withCards.shots[2].cardLines = ['ไม่มีตัวเลข']
withCards.shots[5].say = withCards.shots[4].say // บทซ้ำ ต้องถูกตัด
const built = buildProduction(withCards, req, 20, undefined, true)
const t = built.production.timeline
assert.deepEqual(t[0].card, { title: 'ระยะทาง', lines: ['384,000 กม.'] })
assert.deepEqual(t[1].card, { title: 'คนไทย', lines: ['66 ล้านคน'] })
assert.deepEqual(t[2].card, { title: '', lines: ['ไม่มีตัวเลข'] })
assert.equal(t.length, 27)
assert.ok(built.warnings.some((w) => w.includes('999')))
assert.ok(built.warnings.some((w) => w.includes('บทซ้ำ')))
// แผนที่บันทึกแล้ว (มี card เป็น object) ผ่านตัวตรวจซ้ำแล้วการ์ด/บันทึกกำกับไม่หาย
const again = buildProduction(built.production.plan, req).production
assert.deepEqual(again.timeline[0].card, t[0].card)
assert.equal(again.timeline[0].intent, 'ภาพช็อต 1')
assert.equal(again.plan.mode, 'mix')
assert.equal(buildProduction(withCards, req).production.timeline.length, 28) // แผนที่ผู้ใช้แก้เอง ไม่ตัดบทซ้ำ
console.log('ผ่านทุกข้อ')
