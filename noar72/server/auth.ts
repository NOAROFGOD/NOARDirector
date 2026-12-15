import { limitOf } from '../shared/plans'
import { HttpError, type Env } from './lib'
import { memoAsync } from './once'

type DB = NonNullable<Env['DB']>
export type User = { id: string; name: string; plan: 'admin' | 'free' | 'plus' | 'pro'; quota: number; expires: string | null }

export const sha = async (s: string) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('')
export const today = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10) // เวลาไทย

export const SESSION_COOKIE = 'noar_session'
export const SESSION_SECONDS = 86400 // เข้าสู่ระบบใหม่ทุก 24 ชั่วโมง

export const sessionId = (request: Request) =>
  /(?:^|;\s*)noar_session=([\w-]+)/.exec(request.headers.get('cookie') ?? '')?.[1] ?? ''
export const cookie = (value: string, maxAge: number) =>
  `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`

/** สร้างตารางที่ระบบสมาชิกใช้ (ฐานข้อมูลเดิมจะถูกเติมคอลัมน์ใหม่ให้เอง) */
export const ensureAuthSchema = memoAsync(async (db: DB) => {
  for (const q of [
    'CREATE TABLE IF NOT EXISTS keys (id TEXT PRIMARY KEY, name TEXT NOT NULL, plan TEXT NOT NULL, quota INTEGER NOT NULL, expires TEXT, banned INTEGER NOT NULL DEFAULT 0)',
    'CREATE TABLE IF NOT EXISTS quota (k TEXT PRIMARY KEY, count INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS owners (project TEXT PRIMARY KEY, user TEXT NOT NULL)',
    'CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT NOT NULL)',
    'CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, user TEXT NOT NULL, ref TEXT NOT NULL, expires INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS notices (id TEXT PRIMARY KEY, t TEXT NOT NULL, title TEXT NOT NULL, text TEXT NOT NULL, level TEXT NOT NULL, target TEXT NOT NULL)',
  ]) await db.prepare(q).run()
  for (const col of ['hint', 'note', 'created', 'activated', 'enc', 'plan_until'])
    try { await db.prepare(`ALTER TABLE keys ADD COLUMN ${col} TEXT`).run() } catch { /* มีคอลัมน์แล้ว */ }
})

/** โหมดงบไม่อั้น: สวิตช์ที่ Admin ตั้ง ใช้กับการสร้างของ Admin เท่านั้น */
export const readBoost = async (db: DB, u: User) =>
  u.plan === 'admin' && (await db.prepare("SELECT v FROM settings WHERE k='admin_boost'").first<{ v: string }>())?.v === '1'

export const adminUser = (): User => ({ id: 'admin', name: 'Admin', plan: 'admin', quota: 1000, expires: null })

export function assertUsable(u: User & { banned: number }) {
  if (u.banned) throw new HttpError(403, 'banned', 'Key นี้ถูกระงับ')
  if (u.expires && u.expires < today()) throw new HttpError(403, 'expired', 'Key หมดอายุแล้ว')
}

export async function authenticate(env: Env, db: DB, request: Request): Promise<User> {
  await ensureAuthSchema(db)
  const gone = () => new HttpError(401, 'unauthorized', 'กรุณาเข้าสู่ระบบ')
  const sid = sessionId(request)
  if (!sid) throw gone()
  const s = await db.prepare('SELECT user,ref,expires FROM sessions WHERE id=?').bind(await sha(sid)).first<{ user: string; ref: string; expires: number }>()
  if (!s || s.expires <= Date.now()) throw gone()
  if (s.user === 'admin') {
    if (s.ref !== (await sha(env.ADMIN_KEY!))) throw gone() // เปลี่ยน ADMIN_KEY แล้ว session เก่าใช้ไม่ได้
    return adminUser()
  }
  const u = await db.prepare('SELECT * FROM keys WHERE id=?').bind(s.user).first<User & { banned: number }>()
  if (!u) throw gone()
  assertUsable(u)
  const until = (u as { plan_until?: string | null }).plan_until
  if (until && until < today()) u.plan = 'free' // แพ็กเกจที่ซื้อหมดอายุ
  return u
}

/** หักโควตารายวันตามแพ็กเกจ (เช็กและนับในคำสั่งเดียว กันกดรัว) คืนฟังก์ชันคืนโควตาเมื่องานล้ม */
export async function consume(db: DB, u: User, _request: Request, kind: 'ai' | 'clip' = 'clip') {
  if (u.plan === 'admin') return async () => {}
  const k = `${today()}:${kind}:u:${u.id}`
  const row = await db.prepare('INSERT INTO quota (k,count) VALUES (?,1) ON CONFLICT(k) DO UPDATE SET count=count+1 WHERE count<? RETURNING count')
    .bind(k, limitOf(u.plan, kind) ?? 1_000_000_000).first()
  if (!row) throw new HttpError(429, 'quota', `วันนี้ใช้สิทธิ์${kind === 'ai' ? 'เจนบท' : 'สร้างคลิป'}ครบแล้ว อัปเกรดได้ที่เมนู "บัญชีของฉัน"`)
  return async () => { await db.prepare('UPDATE quota SET count=MAX(0,count-1) WHERE k=?').bind(k).run() }
}
