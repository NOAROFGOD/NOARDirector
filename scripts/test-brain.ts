// ทดสอบการต่อ NOAR Brain กับ /api/generate (โมเดลจำลอง): npm run test:brain
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { onRequestPost as login } from '../functions/api/login'
import { onRequestPost as adminPost } from '../functions/api/admin'
import { onRequestPost as generate } from '../functions/api/generate'
import { onRequestGet as brainAdmin } from '../functions/api/admin/brain/[name]'
import { CRITERIA, applySayPatch } from '../server/brain-v3'
import { createBrain, formatBrainContext, matchCues } from '../shared/brain-v3/retrieve.js'
import { applyCraft, repairPlan, shotHints } from '../shared/brain-v3/direct'
import { checkScript } from '../shared/brain-v3/quality'
import { MODEL, HELDS, HUDS, MOODS, POSES, SHOT_FX, TRANSITIONS, VIEWS, CAMS, buildProduction } from '../shared/director'

const sql = new DatabaseSync(':memory:')
const stmt = (q: string, v: any[] = []): any => ({
  bind: (...a: any[]) => stmt(q, a),
  run: async () => sql.prepare(q).run(...v),
  first: async () => sql.prepare(q).get(...v) ?? null,
  all: async () => ({ results: sql.prepare(q).all(...v) }),
})
const read = (p: string) => readFileSync(new URL('../public' + p, import.meta.url), 'utf8')
const SHOTS = 32
const WHO = ['พนักงาน', 'ลูกค้า', 'ยามกะดึก', 'ป้าขายข้าว']
const ACT = ['ตกใจกับใบเสร็จแผ่นนั้น', 'ซ่อนกระดาษไว้ใต้ลิ้นชัก', 'มองนาฬิกาแล้วกังวล', 'เปิดสมุดบันทึกเก่า', 'ยืนเงียบกลางฝนหน้าร้าน', 'หยิบโทรศัพท์มาดูข้อความ', 'โล่งใจที่ไม่มีใครเห็น', 'เดินกลับเข้าไปคนเดียว']
const LINES = Array.from({ length: SHOTS }, (_, i) => `${WHO[Math.floor(i / 8)]}${ACT[i % 8]}`)
LINES[4] = 'ยอดเงินในใบเสร็จคือ 99999 บาทถ้วน'
const draft = {
  title: 'ร้านสะดวกซื้อตอนตีสาม', hook: 'ใบเสร็จ', tone: '', mode: 'story', ending: 'twist', caption: '', hashtags: [], characters: [],
  shots: Array.from({ length: SHOTS }, (_, i) => ({ sec: 3.5, scene: 'ร้าน', say: LINES[i] })),
}
const NEW_SAY = 'ยอดในใบเสร็จตรงกับเงินที่เขาทำหาย'
let calls: string[] = []
let scores = [3, 4.5]
let prompts: { kind: string; text: string }[] = []
let failReview = false
let usage: object | undefined = { prompt_tokens: 8000, completion_tokens: 3000 } // undefined = Workers AI ไม่ส่ง usage (คิดกรณีแย่สุด)
const sse = (text: string) => new Response(`data: ${JSON.stringify({ response: text, usage })}\n\ndata: [DONE]\n\n`).body
const env: any = {
  ADMIN_KEY: 'admin-secret', DB: { prepare: stmt },
  ASSETS: { fetch: async (u: any) => new Response(read(new URL(typeof u === 'string' ? u : u.url).pathname)) },
  AI: {
    run: async (model: string, input: any) => {
      const sys: string = input.messages[0].content
      const all = input.messages.map((m: any) => m.content).join('\n')
      prompts.push({ kind: input.response_format?.json_schema?.name ?? (sys.includes('ผู้ตรวจบท') ? 'critique' : 'other'), text: all })
      const schema = input.response_format?.json_schema?.name
      if (schema === 'plan') { calls.push(sys.includes('[NOAR BRAIN') ? 'create+brain' : 'create'); return sse(JSON.stringify(draft)) }
      if (schema === 'visual') { calls.push('visual'); return sse('{"shots":[]}') }
      if (sys.includes('NOAR Brain Researcher')) {
        calls.push('brain_research')
        return { response: JSON.stringify({ questions: ['เทคนิคสร้างความขัดแย้งในครอบครัว', 'บทสนทนาไทยที่มีความหมายแฝง', 'การเลือกฉากและพร็อพให้เล่าเรื่อง'] }) }
      }
      if (sys.includes('ผู้ตรวจบท')) {
        calls.push('critique')
        if (failReview) throw new Error('capacity')
        const s = scores.shift()!
        return { response: JSON.stringify({ scores: Object.fromEntries(CRITERIA.map((k: string) => [k, s])), issues: [{ criterion: 'pacing', problem: 'ซ้ำ', fix: 'เปลี่ยน' }] }) }
      }
      if (model === MODEL && sys.includes('แก้เฉพาะช็อต')) { calls.push('revise'); return { response: JSON.stringify({ shots: [{ n: 5, say: NEW_SAY }, { n: 9, say: 'ช็อตที่ไม่ได้สั่งแก้ 123' }] }) } }
      calls.push('other')
      return { response: '{}' }
    },
  },
}
const cookie = (await login({ env, request: new Request('http://x/api/login', { method: 'POST', body: '{"key":"admin-secret"}' }) } as any)).headers.get('set-cookie')!.split(';')[0]
const run = async () => {
  calls = []
  prompts = []
  const jobs: Promise<unknown>[] = []
  const res = await generate({ env, params: {}, waitUntil: (p: Promise<unknown>) => jobs.push(p), request: new Request('http://x/api/generate', { method: 'POST', headers: { cookie }, body: JSON.stringify({ topic: 'ร้านสะดวกซื้อตอนตีสาม มีใบเสร็จประหลาด', genre: 'other' }) }) } as any)
  const body = await res.text()
  const last = JSON.parse(body.trim().split('\n').at(-1)!)
  assert.ok(last.done, body.slice(-500))
  assert.ok(!body.includes('NOAR-SIM') && !body.includes('brainUsage'), 'ผู้ใช้ต้องไม่เห็น Brain')
  return last.done.production
}
const admin = async (name: string, c = cookie) => brainAdmin({ env, params: { name }, waitUntil: () => {}, request: new Request(`http://x/api/admin/brain/${name}`, { headers: { cookie: c } }) } as any)
const says = (p: any) => p.plan.shots.map((s: any) => s.say)

// อ่านคลังไม่ได้ = ไม่สร้าง และไม่เรียก AI (ต้องรันก่อนโหลดคลังสำเร็จครั้งแรก)
const assets = env.ASSETS
env.ASSETS = { fetch: async (u: any) => String(u.url ?? u).includes('/brain/') ? new Response('', { status: 404 }) : assets.fetch(u) }
const blocked = await generate({ env, params: {}, waitUntil: () => {}, request: new Request('http://x/api/generate', { method: 'POST', headers: { cookie }, body: JSON.stringify({ topic: 'ร้านสะดวกซื้อตอนตีสาม' }) }) } as any)
assert.equal(blocked.status, 503)
assert.equal(calls.length, 0)
env.ASSETS = assets

const on = await run()
console.log(calls.join(' '), '| neurons', on.meta.neurons.spent)
assert.ok(calls.includes('create+brain'))
assert.ok(calls.includes('brain_research'), 'GLM ต้องตั้งคำถามค้นคว้าจากสมองหลักเอง')
assert.ok(prompts.some((p) => p.text.includes('[AUTONOMOUS BRAIN RESEARCH')), 'ความรู้ที่ค้นเพิ่มต้องถูกส่งให้ Creator')
assert.equal(calls.filter((c) => c === 'visual').length, 1) // ขั้นจัดภาพต้องรันจริง
assert.equal(says(on).length, SHOTS)
assert.ok(on.meta.neurons.spent <= 940)

assert.ok(calls.includes('revise'))
assert.equal(says(on)[4], NEW_SAY) // บรรทัดที่แต่งตัวเลขถูกแก้
assert.equal(says(on)[8], LINES[8]) // ช็อตที่ไม่ได้สั่งแก้ ห้ามเปลี่ยน

// ความรู้ต้องถึงขั้นจัดภาพ และเปลี่ยนภาพจริง แม้โมเดลจัดภาพไม่ตอบอะไรเลย
const vis = prompts.find((p) => p.kind === 'visual')!.text
assert.ok(vis.includes('คำแนะนำรายช็อตจาก NOAR Brain') && vis.includes('mood=shock'))
assert.equal(on.plan.shots[0].mood, 'shock') // "ตกใจ"
assert.equal(on.plan.shots[2].mood, 'worry') // "กังวล"
assert.equal(on.plan.shots[5].hold, 'phone')
assert.ok(on.plan.shots[12].fx?.includes('rain')) // "ฝน"
assert.ok(new Set(on.plan.shots.map((s: any) => s.mood)).size >= 4)
assert.ok(on.plan.shots.filter((s: any) => s.hold).length <= Math.ceil(SHOTS / 3))
usage = undefined
scores = [3, 4.5]
const worst = await run()
console.log('ไม่มี usage:', calls.join(' '), '| neurons', worst.meta.neurons.spent)
assert.ok(calls.includes('visual'), 'ต้องจัดภาพแม้คิดงบแบบแย่สุด')
assert.ok(worst.meta.neurons.spent <= 940)
usage = { prompt_tokens: 8000, completion_tokens: 3000 }
scores = [3.5, 2]
await run()
failReview = true
await run()

// โหมดงบไม่อั้น: Admin เปิดได้ เพดานเป็น 5000 / ปิดแล้วกลับ 1000
const boost = async (on: boolean, c = cookie) => adminPost({ env, params: {}, waitUntil: () => {}, request: new Request('http://x/api/admin', { method: 'POST', headers: { cookie: c }, body: JSON.stringify({ action: 'boost', on }) }) } as any)
assert.equal((await boost(true, '')).status, 401)
const made = await (await adminPost({ env, params: {}, waitUntil: () => {}, request: new Request('http://x/api/admin', { method: 'POST', headers: { cookie }, body: '{"action":"create","name":"u","days":1}' }) } as any)).json()
const userCookie = (await login({ env, request: new Request('http://x/api/login', { method: 'POST', body: JSON.stringify({ key: made.key }) }) } as any)).headers.get('set-cookie')!.split(';')[0]
assert.equal((await boost(true, userCookie)).status, 403)
assert.equal((await boost(true)).status, 200)
failReview = false
scores = [3, 4.5]
const big = await run()
assert.equal(big.meta.neurons.budget, 4940)
assert.ok(big.meta.neurons.spent <= 4940)
await boost(false)
scores = [3, 4.5]
assert.equal((await run()).meta.neurons.budget, 940)

const reports = (await (await admin('reports')).json()).reports
console.log(reports.map((r: any) => `${r.final?.label} ${r.decisions.join(',')} ${r.error ?? ''}`))
assert.equal(reports.length, 6)
assert.ok(reports[0].applied.some((a: any) => a.card === 'EMO01'), 'รายงานต้องบอกว่าการ์ดไหนเปลี่ยนภาพ')
for (const f of ['brain']) assert.equal((await (await import(`../functions/${f}/[[path]]`)).onRequest()).status, 404)
const counts = (await (await admin('stats')).json()).stats.counts
assert.deepEqual([counts.v3_scenarios, counts.expansion_entries, counts.v2_entries], [50000, 992, 1016])
assert.equal((await admin('reports', '')).status, 401)

// ── ความถูกต้องของคลังและการค้น ──
const b = createBrain(async (n) => JSON.parse(read('/brain/' + n)))
const cards = await b.cards()
const allowed: any = { mood: MOODS, pose: POSES, view: VIEWS, cam: CAMS, fx: SHOT_FX, hud: HUDS, hold: HELDS, trans: TRANSITIONS }
assert.equal(new Set(cards.map((c) => c.id)).size, cards.length)
for (const c of cards) for (const [k, v] of Object.entries(c.apply)) assert.ok(allowed[k]?.includes(v), `${c.id}: ${k}=${v} renderer ไม่รองรับ`)
assert.equal(matchCues('เขาไม่โกรธเลย ทำตามปกติ', cards).filter((h) => ['EMO04', 'REL02'].includes(h.card.id)).length, 0) // ปฏิเสธ + "ตา" ใน "ตาม"
for (const stage of ['think', 'create', 'critique', 'visual']) {
  const found = await b.retrieve({ prompt: 'ลูกสาวกลัวแม่จะรู้ว่าสอบตก เลยซ่อนใบคะแนน' }, { stage })
  const out = formatBrainContext(found, { maxChars: 2800 })
  assert.ok(out.text.length <= 2800 && out.ids.length > 0)
  assert.ok(!out.text.includes('…(ตัด'))
  if (stage === 'create') assert.ok(['EMO02', 'PRP02', 'REL01'].every((id) => out.ids.includes(id)), out.ids.join())
}
const exploration = await b.retrieve({ prompt: 'โครงเรื่อง ความสัมพันธ์ บทสนทนาไทย ฉาก พร็อพ กล้อง อารมณ์' }, { stage: 'explore' })
const explored = formatBrainContext(exploration, { maxChars: 5200 })
assert.ok(explored.ids.length >= 10, 'โหมด explore ต้องค้นคลังได้กว้างกว่าขั้นปกติ')
assert.ok(explored.text.length <= 5200)

// การจับคู่ที่เคยผิดต้องไม่กลับมา
const hint = (say: string) => shotHints([{ say }], cards)[0].apply
assert.equal(hint('นักวิทยาศาสตร์พบว่าดวงจันทร์ค่อยๆ ห่างออกไป').hold, undefined)
assert.equal(hint('แต่เก้าอี้ของตาว่างเปล่ามาสามวันแล้ว').mood, 'sad')
assert.equal(applyCraft({ shots: [{ say: 'เธอยืนเฝ้ารอรถอยู่', items: [], mood: 'calm', view: 'mid', cam: 'drift' }] } as any, shotHints([{ say: 'เธอยืนเฝ้ารอรถอยู่' }], cards)).plan.shots[0].pose, undefined)

// ── ด่านภาพและด่านบท ──
const flat = { title: 't', shots: Array.from({ length: 6 }, (_, i) => ({ say: 'แม่ยืนรอลูกอยู่หน้าบ้าน ' + 'ก'.repeat(i + 1), scene: 'a', bg: 'village_day', items: ['mother'], view: 'close', cam: 'still', pose: 'point', hud: { type: 'target' } })) }
const fixed = repairPlan({ ...flat, shots: flat.shots.map((s, i) => (i === 0 ? { ...s, card: { title: '', lines: ['x'] } } : s)) } as any).plan.shots
assert.equal(fixed[0].view, 'mid')
assert.ok(!fixed[0].hud && !(fixed[1].hud && fixed[2].hud))
assert.notEqual(fixed[1].pose, 'point')
assert.ok(!fixed.some((s, i) => i >= 2 && s.view === fixed[i - 1].view && s.view === fixed[i - 2].view && s.cam === fixed[i - 1].cam && s.cam === fixed[i - 2].cam))
const picked = applyCraft({ shots: [{ say: 'เขาตกใจมาก', scene: 'a', items: [], mood: 'happy', view: 'wide', cam: 'left' }] } as any, shotHints([{ say: 'เขาตกใจมาก' }], cards)).plan.shots[0]
assert.deepEqual([picked.mood, picked.view, picked.cam], ['happy', 'wide', 'left']) // ไม่ทับค่าที่โมเดลเลือกเอง

const userReq: any = { topic: 'x', genre: 'other', voice: 'male', music: 'auto', brand: '', source: 'user' }
const userShots = [{ sec: 4, say: 'แม่ยืนรอลูกอยู่หน้าบ้าน', scene: 'a', bg: 'village_day', items: ['woman'], speaker: 'woman' }]
const guarded = buildProduction({ title: 't', shots: userShots }, userReq, 1, { shots: [{ n: 1, items: [], hudType: 'notify', hudText: 'โอนเงิน 999,999 บาท' }] }).production
assert.ok(guarded.plan.shots[0].items.includes('woman')) // คนพูดต้องไม่หายจากภาพ
assert.ok(!guarded.plan.shots[0].hud) // HUD แต่งข้อความ/ตัวเลขต้องถูกตัด

assert.deepEqual(checkScript([{ say: 'สวัสดีครับวันนี้เราจะมาคุยกัน' }, { say: 'เขารู้สึกเสียใจมากเหลือเกิน' }, { say: 'ยอดเงินหายไป 500 บาท' }, { say: 'ยอดเงินหายไป 500 บาท' }]).map((x) => x.code),
  ['weak_hook', 'told_emotion', 'unsupported_number', 'duplicate', 'unsupported_number'])
const patched = applySayPatch({ shots: [{ say: 'เขาเปิดประตูเข้าบ้านช้าๆ' }] }, { shots: [{ n: 1, say: 'เขาเจอเงิน 700 บาทบนโต๊ะ' }] }, new Set([1]), '')
assert.deepEqual([patched.changed, patched.rejected], [[], [1]]) // แก้แล้วแย่ลง = ทิ้ง
console.log('ผ่านทั้งหมด')
