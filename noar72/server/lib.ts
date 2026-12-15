import { DirectorError, type Production } from '../shared/director'
import { authenticate, type User } from './auth'
import type { TtsEnv } from './tts/types'
import { memoAsync } from './once'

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
  MUSE_API_KEY?: string // Optional Meta Model API key for true raster-image review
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

type DB = NonNullable<Env['DB']>
/** สร้างตารางหลักครั้งเดียวต่อ isolate (เดิมรันทุกคำขอ = เสียเวลา D1 หลายรอบต่อคำขอ) */
const ensureCoreSchema = memoAsync(async (db: DB) => {
  await db.prepare(
    'CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, title TEXT NOT NULL, genre TEXT NOT NULL, shots INTEGER NOT NULL, updated TEXT NOT NULL, data TEXT NOT NULL)',
  ).run()
  await db.prepare('CREATE TABLE IF NOT EXISTS usage (day TEXT PRIMARY KEY, count INTEGER NOT NULL)').run()
  await db.prepare('CREATE TABLE IF NOT EXISTS project_versions (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, created_at TEXT NOT NULL, reason TEXT NOT NULL, title TEXT NOT NULL, data TEXT NOT NULL)').run()
  await db.prepare('CREATE INDEX IF NOT EXISTS idx_project_versions_project_created ON project_versions(project_id, created_at DESC)').run()
})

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
      await ensureCoreSchema(env.DB)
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

/** Optimistic compare-and-swap save for long-running AI review/repair jobs. */
export async function saveProjectIfUnchanged(db: NonNullable<Env['DB']>, id: string, expectedData: string, p: Production) {
  const nextData = JSON.stringify(p)
  const result: any = await db.prepare(
    'UPDATE projects SET title=?,genre=?,shots=?,updated=?,data=? WHERE id=? AND data=?',
  ).bind(p.plan.title, p.meta.genre, p.timeline.length, new Date().toISOString(), nextData, id, expectedData).run()
  if (typeof result?.meta?.changes === 'number' && result.meta.changes === 0)
    throw new HttpError(409, 'project_conflict', 'โปรเจกต์ถูกแก้ไขจากอีกหน้าต่างระหว่างการตรวจภาพ กรุณาโหลดข้อมูลล่าสุดแล้วลองใหม่')
  if (typeof result?.meta?.changes !== 'number') {
    const row = await db.prepare('SELECT data FROM projects WHERE id=?').bind(id).first<{ data: string }>()
    if (!row || row.data !== nextData)
      throw new HttpError(409, 'project_conflict', 'ไม่สามารถยืนยันการบันทึกเวอร์ชันล่าสุดได้ กรุณาโหลดโปรเจกต์ใหม่')
  }
}


/** Store an immutable project snapshot before destructive edits; retain the newest 30 per project. */
export async function createProjectSnapshot(db: NonNullable<Env['DB']>, id: string, data: string, reason: string) {
  let parsed: any
  try { parsed = JSON.parse(data) } catch { throw new HttpError(500, 'corrupt_project', 'ไม่สามารถสำรองโปรเจกต์ที่ข้อมูลเสียหายได้') }
  const snapshotId = crypto.randomUUID()
  await db.prepare('INSERT INTO project_versions (id,project_id,created_at,reason,title,data) VALUES (?,?,?,?,?,?)')
    .bind(snapshotId, id, new Date().toISOString(), reason.slice(0, 80), String(parsed?.plan?.title ?? 'Untitled'), data).run()
  await db.prepare(`DELETE FROM project_versions WHERE project_id=? AND id NOT IN (SELECT id FROM project_versions WHERE project_id=? ORDER BY created_at DESC, id DESC LIMIT 30)`)
    .bind(id, id).run()
  return snapshotId
}
