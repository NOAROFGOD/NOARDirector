import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { onRequestGet as list, onRequestPost as admin } from '../functions/api/admin'
import { onRequestPost as login } from '../functions/api/login'
import { onRequestPost as logout } from '../functions/api/logout'
import { onRequestGet as me } from '../functions/api/me'
import { authenticate, consume, sha } from '../server/auth'

const s = new DatabaseSync(':memory:')
const stmt = (q: string, a: any[] = []): any => ({ bind: (...v: any[]) => stmt(q, v), run: async () => s.prepare(q).run(...a), first: async () => s.prepare(q).get(...a) ?? null, all: async () => ({ results: s.prepare(q).all(...a) }) })
const DB = { prepare: (q: string) => stmt(q) }
const env: any = { DB, ADMIN_KEY: 'boss-secret' }
const DEV = '11111111-1111-1111-1111-111111111111'

// ตาราง keys แบบเดิม + คีย์รุ่นเก่า ต้องยังใช้ได้หลังอัปเกรด
s.exec('CREATE TABLE keys (id TEXT PRIMARY KEY, name TEXT NOT NULL, plan TEXT NOT NULL, quota INTEGER NOT NULL, expires TEXT, banned INTEGER NOT NULL DEFAULT 0)')
const OLD = 'NOAR-0123456789abcdef01234567'
s.prepare('INSERT INTO keys (id,name,plan,quota,banned) VALUES (?,?,?,?,0)').run(await sha(OLD), 'old', 'free', 3)

const req = (cookie = '', body?: unknown, ip = '1.1.1.1') =>
  new Request('http://x/', { method: body ? 'POST' : 'GET', headers: { cookie, 'x-device-id': DEV, 'cf-connecting-ip': ip }, body: body ? JSON.stringify(body) : undefined })
const run = async (fn: any, r: Request) => { const res = await fn({ env, params: {}, request: r }); return { status: res.status, body: (await res.json()) as any, cookie: (res.headers.get('set-cookie') ?? '').split(';')[0] } }
const signIn = (key: string, ip?: string) => run(login, req('', { key }, ip))

assert.equal((await signIn(OLD)).status, 200)
const boss = await signIn('boss-secret')
assert.equal(boss.body.plan, 'admin')
assert.equal((await run(me, req(boss.cookie))).body.usage.clip.limit, null)
const act = (body: object, cookie = boss.cookie) => run(admin, req(cookie, body))

const a = (await act({ action: 'create', name: 'a', days: 30 })).body.key as string
assert.match(a, /^[A-Z2-9]{4}(-[A-Z2-9]{4}){3}$/)
const b = (await act({ action: 'create', name: 'b' })).body.key as string
assert.equal((await act({ action: 'create', key: a })).status, 409)
assert.equal((await act({ action: 'create', key: 'short' })).status, 400)

assert.equal((await signIn('wrong')).status, 401)
const ca = await signIn(a.toLowerCase()), cb = await signIn(b)
assert.equal(ca.status, 200)
assert.equal((await run(me, req())).status, 401)
assert.equal((await run(me, req('noar_session=forged'))).status, 401)
assert.equal((await act({ action: 'create' }, ca.cookie)).status, 403)
assert.equal((await run(list, req(ca.cookie))).status, 403)

const profile = (await run(me, req(ca.cookie))).body
assert.equal(profile.name, 'a'); assert.equal(profile.usage.clip.limit, 3); assert.ok(profile.activated && profile.expires && profile.hint.includes('••••'))

const ua = await authenticate(env, DB, req(ca.cookie))
for (let i = 0; i < 3; i++) await consume(DB, ua, req(ca.cookie))
await assert.rejects(consume(DB, ua, req(ca.cookie)), /ครบโควตา/)
await assert.rejects(consume(DB, await authenticate(env, DB, req(cb.cookie)), req(cb.cookie)), /ครบโควตา/) // อุปกรณ์เดียวกัน

// แจ้งเตือน: เห็นเฉพาะของตัวเองกับของทุกคน
await act({ action: 'notice', text: 'all' })
await act({ action: 'notice', text: 'only-a', target: ua.id })
assert.equal((await run(me, req(ca.cookie))).body.notices.length, 2)
assert.deepEqual((await run(me, req(cb.cookie))).body.notices.map((n: any) => n.text), ['all'])

const before = profile.expires
assert.equal((await act({ action: 'extend', id: ua.id, days: 7 })).body.expires > before, true)
const idB = await sha(b)
assert.equal((await act({ action: 'extend', id: idB, days: 7 })).status, 400) // ตลอดชีพ

await act({ action: 'update', id: ua.id, name: 'a', plan: 'free', banned: 1 })
assert.equal((await run(me, req(ca.cookie))).status, 403)
assert.equal((await signIn(a)).status, 403)
await act({ action: 'delete', id: idB })
assert.equal((await run(me, req(cb.cookie))).status, 401) // ถูกเตะทันที

await run(logout, req(boss.cookie, {}))
assert.equal((await run(me, req(boss.cookie))).status, 401)
const again = await signIn('boss-secret')
env.ADMIN_KEY = 'rotated-secret'
assert.equal((await run(me, req(again.cookie))).status, 401)

// กันเดารหัส
for (let i = 0; i < 10; i++) assert.equal((await signIn('nope' + i, '9.9.9.9')).status, 401)
assert.equal((await signIn('rotated-secret', '9.9.9.9')).status, 429)
assert.equal((await signIn('rotated-secret', '8.8.8.8')).status, 200)
console.log('auth/session/quota/admin ok')
