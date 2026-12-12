// ทดสอบการต่อ Brain V3 กับ /api/generate (โมเดลจำลอง): npx tsx scripts/test-brain-v3.ts
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { onRequestPost as login } from '../functions/api/login'
import { onRequestPost as adminPost } from '../functions/api/admin'
import { onRequestPost as generate } from '../functions/api/generate'
import { onRequestGet as brainAdmin } from '../functions/api/admin/brain/[name]'
import { CRITERIA } from '../shared/brain-v3/pipeline.js'
import { MODEL } from '../shared/director'

const sql = new DatabaseSync(':memory:')
const stmt = (q: string, v: any[] = []): any => ({
  bind: (...a: any[]) => stmt(q, a),
  run: async () => sql.prepare(q).run(...v),
  first: async () => sql.prepare(q).get(...v) ?? null,
  all: async () => ({ results: sql.prepare(q).all(...v) }),
})
const read = (p: string) => readFileSync(new URL('../public' + p, import.meta.url), 'utf8')
const SHOTS = 32
const draft = {
  title: 'ร้านสะดวกซื้อตอนตีสาม', hook: 'ใบเสร็จ', tone: '', mode: 'story', ending: 'twist', caption: '', hashtags: [], characters: [],
  shots: Array.from({ length: SHOTS }, (_, i) => ({ sec: 3.5, scene: 'ร้าน', say: `ตอนที่ ${i + 1} พนักงานมองใบเสร็จแล้วเงียบไปพักหนึ่ง` })),
}
const NEW_SAY = 'พนักงานพลิกใบเสร็จแล้วเจอลายมือตัวเอง'
let calls: string[] = []
let scores = [3, 4.5]
let failReview = false
let usage: object | undefined = { prompt_tokens: 8000, completion_tokens: 3000 } // undefined = Workers AI ไม่ส่ง usage (คิดกรณีแย่สุด)
const sse = (text: string) => new Response(`data: ${JSON.stringify({ response: text, usage })}\n\ndata: [DONE]\n\n`).body
const env: any = {
  ADMIN_KEY: 'admin-secret', DB: { prepare: stmt },
  ASSETS: { fetch: async (u: any) => new Response(read(new URL(typeof u === 'string' ? u : u.url).pathname)) },
  AI: {
    run: async (model: string, input: any) => {
      const sys: string = input.messages[0].content
      const schema = input.response_format?.json_schema?.name
      if (schema === 'plan') { calls.push(sys.includes('[NOAR BRAIN') ? 'create+v3' : 'create'); return sse(JSON.stringify(draft)) }
      if (schema === 'visual') { calls.push('visual'); return sse('{"shots":[]}') }
      if (sys.includes('ผู้ตรวจบท')) {
        calls.push('critique')
        if (failReview) throw new Error('capacity')
        const s = scores.shift()!
        return { response: JSON.stringify({ scores: Object.fromEntries(CRITERIA.map((k: string) => [k, s])), issues: [{ criterion: 'pacing', problem: 'ซ้ำ', fix: 'เปลี่ยน' }] }) }
      }
      if (model === MODEL && sys.includes('แก้เฉพาะช็อต')) { calls.push('revise'); return { response: JSON.stringify({ shots: [{ n: 2, say: NEW_SAY }] }) } }
      calls.push('other')
      return { response: '{}' }
    },
  },
}
const cookie = (await login({ env, request: new Request('http://x/api/login', { method: 'POST', body: '{"key":"admin-secret"}' }) } as any)).headers.get('set-cookie')!.split(';')[0]
const run = async () => {
  calls = []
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
assert.ok(calls.includes('create+v3'))
assert.equal(calls.filter((c) => c === 'visual').length, 1) // ขั้นจัดภาพต้องรันจริง
assert.equal(says(on).length, SHOTS)
assert.ok(on.meta.neurons.spent <= 940)

assert.ok(calls.includes('revise'))
assert.equal(says(on)[1], NEW_SAY)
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
for (const f of ['brain', 'knowledge']) assert.equal((await (await import(`../functions/${f}/[[path]]`)).onRequest()).status, 404)
assert.equal((await (await admin('stats')).json()).stats.counts.v3_scenarios, 50000)
assert.equal((await admin('reports', '')).status, 401)
console.log('ผ่านทั้งหมด')
