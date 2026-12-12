// ทดสอบหน้า Admin: สถิติ Neurons + คัดลอกคีย์ภายหลัง: npx tsx scripts/test-admin.ts
import { assets } from './mock-assets'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { onRequestPost as login } from '../functions/api/login'
import { onRequestGet as adminGet, onRequestPost as adminPost } from '../functions/api/admin'
import { onRequestPost as generate } from '../functions/api/generate'
import { onRequestPost as questions } from '../functions/api/questions'
import { MODEL } from '../shared/director'
import { openKey, sealKey } from '../server/usage'

const sql = new DatabaseSync(':memory:')
const stmt = (q: string, v: any[] = []): any => ({
  bind: (...a: any[]) => stmt(q, a),
  run: async () => sql.prepare(q).run(...v),
  first: async () => sql.prepare(q).get(...v) ?? null,
  all: async () => ({ results: sql.prepare(q).all(...v) }),
})
const script = 'ผู้บรรยาย: คืนนั้นดวงจันทร์หายไปจากฟ้า\nต้น: ยาย ดวงจันทร์ไปไหนแล้วครับ\nยาย: ใจเย็นๆ หลานรัก พรุ่งนี้มันก็กลับมา'
let failCreator = false
const env: any = {
  ASSETS: assets,
  ADMIN_KEY: 'admin-secret', DB: { prepare: stmt },
  AI: {
    run: async (model: string, input: any) => {
      if (input.response_format?.json_schema?.name === 'questions')
        return { choices: [{ message: { content: '{"questions":[{"q":"ก","options":["x"]},{"q":"ข","options":["y"]}]}' } }], usage: { prompt_tokens: 500, completion_tokens: 200 } }
      if (model === MODEL) {
        if (failCreator) throw new Error('capacity')
        const { segments } = JSON.parse(input.messages[1].content)
        const body = JSON.stringify({ title: 'ดวงจันทร์', tone: '', caption: '', hashtags: [], characters: [], shots: segments.map((s: any) => ({ n: s.n, scene: 'ก', bg: 'village_night', items: [], view: 'mid', cam: 'push', mood: 'calm', intent: '' })) })
        return new Response(`data: ${JSON.stringify({ response: body })}\n\ndata: ${JSON.stringify({ usage: { prompt_tokens: 3000, completion_tokens: 800 } })}\n\ndata: [DONE]\n\n`).body
      }
      return { choices: [{ message: { content: '{"shots":[]}' } }], usage: { prompt_tokens: 2000, completion_tokens: 300 } }
    },
  },
}
const signIn = async (key: string) => (await login({ env, request: new Request('http://x/api/login', { method: 'POST', body: JSON.stringify({ key }) }) } as any)).headers.get('set-cookie')!.split(';')[0]
const req = (fn: any, cookie: string, path: string, body?: unknown, method = body ? 'POST' : 'GET') =>
  fn({ env, params: {}, waitUntil: () => {}, request: new Request(`http://x${path}`, { method, headers: { cookie, 'x-device-id': '11111111-2222-3333-4444-555555555555' }, ...(body ? { body: JSON.stringify(body) } : {}) }) } as any)

// คีย์: เข้ารหัส/ถอด
const sealed = await sealKey('a', 'ABCD-EFGH')
assert.ok(!sealed.includes('ABCD'))
assert.equal(await openKey('a', sealed), 'ABCD-EFGH')
assert.equal(await openKey('b', sealed), null) // ADMIN_KEY เปลี่ยน → ถอดไม่ได้

const admin = await signIn('admin-secret')
const made = await (await req(adminPost, admin, '/api/admin', { action: 'create', name: 'สมชาย', plan: 'plus', quota: 10, days: 30 })).json()
const list = await (await req(adminGet, admin, '/api/admin')).json()
const row = list.users[0]
assert.equal(row.copyable, 1)
assert.ok(!('enc' in row)) // ไม่ส่งคีย์ที่เข้ารหัสออกไป
assert.ok(!JSON.stringify(list).includes(made.key))
const shown = await (await req(adminPost, admin, '/api/admin', { action: 'reveal', id: row.id })).json()
assert.equal(shown.key, made.key) // กดคัดลอกภายหลังได้คีย์เดิม
// คีย์รุ่นเก่า (ไม่มีสำเนา)
sql.prepare("INSERT INTO keys (id,name,plan,quota,expires,banned,hint) VALUES ('old','เก่า','free',3,NULL,0,'OLD1••••')").run()
const oldRes = await req(adminPost, admin, '/api/admin', { action: 'reveal', id: 'old' })
assert.equal(oldRes.status, 410)
// ผู้ใช้ทั่วไปดูไม่ได้
const userCookie = await signIn(made.key)
assert.equal((await req(adminPost, userCookie, '/api/admin', { action: 'reveal', id: row.id })).status, 403)
assert.equal((await req(adminGet, userCookie, '/api/admin?view=usage')).status, 403)

// ผู้ใช้สร้าง 1 เรื่อง + ถาม 1 ครั้ง + ล้ม 1 ครั้ง
await (await req(questions, userCookie, '/api/questions', { topic: 'ดวงจันทร์หาย', genre: 'whatif' })).json()
const ok = JSON.parse((await (await req(generate, userCookie, '/api/generate', { source: 'user', script, genre: 'legend' })).text()).trim().split('\n').at(-1)!)
assert.ok(ok.done)
failCreator = true
const bad = JSON.parse((await (await req(generate, userCookie, '/api/generate', { source: 'user', script, genre: 'legend' })).text()).trim().split('\n').at(-1)!)
assert.ok(bad.error)

const u = await (await req(adminGet, admin, '/api/admin?view=usage')).json()
const spent = ok.done.production.meta.neurons.spent
assert.equal(u.totals.today.s, 1)
assert.equal(u.totals.today.q, 1)
assert.equal(u.totals.today.f, 1) // ขั้นประชุม GLM ใช้ Neurons ไปแล้วก่อน Gemma ล้ม จึงบันทึกไว้
assert.equal(u.stories.length, 1)
assert.equal(u.stories[0].neurons, spent)
assert.equal(u.stories[0].owner, 'สมชาย')
assert.equal(u.stories[0].source, 'user')
assert.equal(u.users[0].name, 'สมชาย')
assert.equal(u.users[0].stories, 1)
assert.ok(u.totals.today.n > spent) // รวมขั้นถามด้วย
assert.equal(u.daily[0].stories, 1)
assert.equal(u.freePerDay, 10000)
const after = await (await req(adminGet, admin, '/api/admin')).json()
const me = after.users.find((x: any) => x.name === 'สมชาย')
assert.equal(me.stories30, 1)
assert.ok(me.neurons30 > 0)
assert.equal(me.aiToday, 1) // ล้มแล้วคืนโควตา
console.log(`admin ok — เรื่องละ ${spent} Neurons, วันนี้รวม ${u.totals.today.n}`)
