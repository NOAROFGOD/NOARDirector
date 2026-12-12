import { DirectorError, type Production } from '../shared/director'
import { authenticate, type User } from './auth'
import type { TtsEnv } from './tts/types'

export interface Stmt {
  bind(...v: unknown[]): Stmt
  run(): Promise<unknown>
  first<T>(): Promise<T | null>
  all<T>(): Promise<{ results: T[] }>
}
export interface R2Object { body: ReadableStream; size: number; httpEtag: string }
export interface R2Bucket {
  put(key: string, value: ArrayBuffer, opts?: { httpMetadata?: { contentType?: string } }): Promise<unknown>
  get(key: string): Promise<R2Object | null>
  list(opts: { prefix: string }): Promise<{ objects: { key: string; size: number }[] }>
  head(key: string): Promise<unknown | null>
}
export interface Env extends TtsEnv {
  AI?: { run(model: string, input: unknown): Promise<unknown> }
  DB?: { prepare(sql: string): Stmt }
  AUDIO?: R2Bucket // Cloudflare R2 เก็บไฟล์เสียง (Phase 4)
  ADMIN_KEY?: string
  TTS_USER_CHARS?: string
  DAILY_LIMIT?: string
  TTS_DAILY_CHARS?: string
  TTS_PROVIDER?: string
}
export type Ctx = { request: Request; env: Env; params: Record<string, string>; user?: User; waitUntil: (p: Promise<unknown>) => void }

export const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })

export class HttpError extends Error {
  status: number
  code: string
  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

/** ตรวจรหัสเข้าสตูดิโอ ตั้งค่า DB และดักข้อผิดพลาดทุกกรณี (ปิดใช้งานถ้าไม่ได้ตั้งรหัส) */
export const guard =
  (fn: (ctx: Ctx, db: NonNullable<Env['DB']>) => Promise<Response>) => async (ctx: Ctx) => {
    try {
      const { env, request } = ctx
      if (!env.ADMIN_KEY || !env.DB)
        throw new HttpError(503, 'not_configured', 'Backend ยังตั้งค่าไม่ครบ (ADMIN_KEY / D1 ชื่อ DB)')
      ctx.user = await authenticate(env, env.DB, request)
      const pid = new URL(request.url).pathname.match(/^\/api\/projects\/([^/]+)/)?.[1]
      if (pid && ctx.user.plan !== 'admin' && !(await env.DB.prepare('SELECT 1 AS x FROM owners WHERE project=? AND user=?').bind(pid, ctx.user.id).first()))
        throw new HttpError(404, 'not_found', 'ไม่พบโปรเจกต์')
      await env.DB.prepare(
        'CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, title TEXT NOT NULL, genre TEXT NOT NULL, shots INTEGER NOT NULL, updated TEXT NOT NULL, data TEXT NOT NULL)',
      ).run()
      await env.DB.prepare('CREATE TABLE IF NOT EXISTS usage (day TEXT PRIMARY KEY, count INTEGER NOT NULL)').run()
      return await fn(ctx, env.DB)
    } catch (e) {
      if (e instanceof HttpError) return json({ error: { code: e.code, message: e.message } }, e.status)
      if (e instanceof DirectorError)
        return json({ error: { code: e.code, message: e.message } }, e.code === 'bad_request' ? 400 : 502)
      console.error(e)
      return json({ error: { code: 'server_error', message: 'เกิดข้อผิดพลาดที่เซิร์ฟเวอร์' } }, 500)
    }
  }

export async function readJson(request: Request, max = 100_000): Promise<unknown> {
  const body = await request.text()
  if (body.length > max) throw new HttpError(413, 'too_large', 'ข้อมูลใหญ่เกินไป')
  try {
    return JSON.parse(body)
  } catch {
    throw new HttpError(400, 'bad_request', 'JSON ไม่ถูกต้อง')
  }
}

export async function saveProject(db: NonNullable<Env['DB']>, id: string, p: Production) {
  await db
    .prepare('INSERT OR REPLACE INTO projects (id,title,genre,shots,updated,data) VALUES (?,?,?,?,?,?)')
    .bind(id, p.plan.title, p.meta.genre, p.timeline.length, new Date().toISOString(), JSON.stringify(p))
    .run()
}
