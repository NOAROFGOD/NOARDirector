// Backend ของระบบเสียง: ตาราง D1, โควตา, cache (D1 + R2), เรียก Provider Adapter
// API Secret อยู่ใน env ของ Functions เท่านั้น ไม่เคยส่งไปหน้าเว็บ
import { PROVIDER_IDS, PROVIDER_LABEL, VOICES, AudioInputError, lineHash, prepareLine, sanitizeSettings, type AudioSettings, type ProviderId } from '../shared/audio'
import { HttpError, type Env, type R2Bucket } from './lib'
import { TtsError, defaultProvider, isReady, providers, requireProvider } from './tts'

type DB = NonNullable<Env['DB']>

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS audio_assets (
    id TEXT PRIMARY KEY, kind TEXT NOT NULL, provider TEXT NOT NULL, voice TEXT NOT NULL, text TEXT NOT NULL,
    chars INTEGER NOT NULL, duration REAL NOT NULL, bytes INTEGER NOT NULL, mime TEXT NOT NULL, r2_key TEXT NOT NULL,
    params TEXT NOT NULL, created TEXT NOT NULL, last_used TEXT NOT NULL, hits INTEGER NOT NULL DEFAULT 0)`,
  'CREATE TABLE IF NOT EXISTS audio_projects (project_id TEXT PRIMARY KEY, settings TEXT NOT NULL, updated TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS tts_usage (day TEXT PRIMARY KEY, chars INTEGER NOT NULL)',
]
let ready: WeakSet<object> | undefined
export async function ensureAudioSchema(db: DB) {
  ready ??= new WeakSet()
  if (ready.has(db)) return
  for (const sql of SCHEMA) await db.prepare(sql).run()
  ready.add(db)
}

const day = () => new Date().toISOString().slice(0, 10)
const dailyLimit = (env: Env) => Math.max(500, Math.floor(Number(env.TTS_DAILY_CHARS)) || 30_000)
const TIMEOUT_MS = 25_000
const HASH = /^[0-9a-f]{64}$/

export const requireBucket = (env: Env): R2Bucket => {
  if (!env.AUDIO) throw new HttpError(503, 'tts_not_configured', 'ยังไม่ได้ผูก R2 bucket (binding ชื่อ AUDIO) สำหรับเก็บไฟล์เสียง')
  return env.AUDIO
}

/** แปลงข้อผิดพลาดของ Adapter/ข้อมูลเข้า ให้เป็น HttpError เดียวกับ Backend ส่วนอื่น */
const asHttp = (e: unknown): never => {
  if (e instanceof AudioInputError) throw new HttpError(400, 'bad_request', e.message)
  throw e
}

async function prepare(raw: unknown) {
  try {
    const p = prepareLine(raw)
    return { p, hash: await lineHash(p) }
  } catch (e) {
    return asHttp(e)
  }
}

// ───── GET /api/voice/config ─────
export async function voiceConfig(env: Env, db: DB) {
  await ensureAudioSchema(db)
  const used = await db.prepare('SELECT chars FROM tts_usage WHERE day=?').bind(day()).first<{ chars: number }>()
  const customEleven = parseCustomVoices(env.ELEVENLABS_VOICES)
  return {
    providers: PROVIDER_IDS.filter((id) => id !== 'mock' || env.TTS_ALLOW_MOCK === '1').map((id) => ({
      id,
      label: PROVIDER_LABEL[id],
      configured: isReady(id, env),
      voices: [...VOICES.filter((v) => v.provider === id), ...(id === 'elevenlabs' ? customEleven : [])],
    })),
    default: defaultProvider(env),
    storage: !!env.AUDIO,
    quota: { chars: used?.chars ?? 0, limit: dailyLimit(env) },
  }
}

function parseCustomVoices(raw?: string) {
  try {
    const arr = JSON.parse(raw ?? '[]') as { id: string; name: string; gender?: string }[]
    return arr
      .filter((v) => /^[A-Za-z0-9]{10,40}$/.test(v?.id) && typeof v.name === 'string')
      .slice(0, 20)
      .map((v) => ({ id: `elevenlabs:${v.id}`, provider: 'elevenlabs' as const, label: v.name.slice(0, 40), gender: v.gender === 'female' ? ('female' as const) : ('male' as const) }))
  } catch {
    return []
  }
}

// ───── POST /api/voice/lookup — ดูว่าบรรทัดไหนมีใน cache แล้ว (ไม่เรียก AI ไม่เสียโควตา) ─────
export async function voiceLookup(db: DB, body: unknown) {
  const lines = (body as { lines?: unknown })?.lines
  if (!Array.isArray(lines) || lines.length > 60) throw new HttpError(400, 'bad_request', 'รายการบรรทัดไม่ถูกต้อง (สูงสุด 60)')
  await ensureAudioSchema(db)
  const prepared = await Promise.all(lines.map((l) => prepare(l)))
  const ids = [...new Set(prepared.map((x) => x.hash))]
  const found = new Map<string, number>()
  if (ids.length) {
    const { results } = await db
      .prepare(`SELECT id,duration FROM audio_assets WHERE id IN (${ids.map(() => '?').join(',')})`)
      .bind(...ids)
      .all<{ id: string; duration: number }>()
    for (const r of results) found.set(r.id, r.duration)
  }
  return { lines: prepared.map(({ hash, p }) => ({ hash, provider: p.provider, ready: found.has(hash), duration: found.get(hash) ?? null })) }
}

// ───── POST /api/voice/synthesize — cache ก่อน ไม่พบจึงเรียก Provider ─────
export async function voiceSynthesize(env: Env, db: DB, body: unknown) {
  const { p, hash } = await prepare(body)
  const bucket = requireBucket(env)
  await ensureAudioSchema(db)
  const now = new Date().toISOString()

  const hit = await db.prepare('SELECT duration,bytes,mime,r2_key FROM audio_assets WHERE id=?').bind(hash).first<{ duration: number; bytes: number; mime: string; r2_key: string }>()
  if (hit && (await bucket.head(hit.r2_key))) {
    await db.prepare('UPDATE audio_assets SET hits=hits+1,last_used=? WHERE id=?').bind(now, hash).run()
    return { hash, cached: true, duration: hit.duration, bytes: hit.bytes, charged: 0 }
  }

  const provider = requireProvider(p.provider, env) // ไม่มี Secret -> แจ้ง Error ก่อนแตะโควตา
  const limit = dailyLimit(env)
  const reserved = await db
    .prepare('INSERT INTO tts_usage (day,chars) VALUES (?,?) ON CONFLICT(day) DO UPDATE SET chars=chars+? WHERE chars+? <= ? RETURNING chars')
    .bind(day(), p.chars, p.chars, p.chars, limit)
    .first<{ chars: number }>()
  if (!reserved) throw new HttpError(429, 'tts_daily_limit', `ครบโควตาเสียงพากย์ ${limit} ตัวอักษรของวันนี้แล้ว (รีเซ็ต 07:00 น.) เสียงที่สร้างไว้แล้วยังเล่นได้`)

  const refund = () =>
    db.prepare('UPDATE tts_usage SET chars=MAX(0,chars-?) WHERE day=?').bind(p.chars, day()).run().catch((e) => console.error('refund', e))
  let out
  try {
    out = await provider.synthesize({ voice: p.voice, parts: p.parts, prosody: p.prosody, signal: AbortSignal.timeout(TIMEOUT_MS) }, env)
  } catch (e) {
    await refund()
    if (e instanceof TtsError) return asHttp(e)
    console.error('tts', p.provider, e)
    throw new HttpError(502, 'tts_unavailable', 'บริการเสียงไม่พร้อมใช้งาน (ระบบภาพเคลื่อนไหวยังใช้ได้ตามปกติ)')
  }

  const r2Key = `voice/${hash.slice(0, 2)}/${hash}`
  try {
    await bucket.put(r2Key, out.audio, { httpMetadata: { contentType: out.mime } })
    await db
      .prepare('INSERT OR REPLACE INTO audio_assets (id,kind,provider,voice,text,chars,duration,bytes,mime,r2_key,params,created,last_used,hits) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,0)')
      .bind(hash, 'voice', p.provider, p.voice, p.parts.join(' | '), p.chars, out.duration, out.audio.byteLength, out.mime, r2Key, JSON.stringify(p.prosody), now, now)
      .run()
  } catch (e) {
    console.error('store', e)
    await refund()
    throw new HttpError(502, 'storage_failed', 'บันทึกไฟล์เสียงลง R2/D1 ไม่สำเร็จ ลองอีกครั้ง')
  }
  return { hash, cached: false, duration: out.duration, bytes: out.audio.byteLength, charged: p.chars }
}

// ───── GET /api/voice/audio/:hash ─────
export async function voiceAudio(env: Env, db: DB, hash: string) {
  if (!HASH.test(hash)) throw new HttpError(400, 'bad_request', 'รหัสไฟล์เสียงไม่ถูกต้อง')
  const bucket = requireBucket(env)
  await ensureAudioSchema(db)
  const row = await db.prepare('SELECT mime,r2_key FROM audio_assets WHERE id=?').bind(hash).first<{ mime: string; r2_key: string }>()
  const obj = row && (await bucket.get(row.r2_key))
  if (!row || !obj) throw new HttpError(404, 'not_found', 'ไม่พบไฟล์เสียง (ต้องสร้างใหม่)')
  return new Response(obj.body, {
    headers: {
      'Content-Type': row.mime,
      'Content-Length': String(obj.size),
      ETag: obj.httpEtag,
      // ไฟล์ตั้งชื่อด้วย hash ของเนื้อหา จึงแคชในเบราว์เซอร์ได้ตลอด (เฉพาะผู้ใช้นี้)
      'Cache-Control': 'private, max-age=31536000, immutable',
    },
  })
}

// ───── GET/PUT /api/projects/:id/audio ─────
export async function getAudioSettings(db: DB, projectId: string): Promise<AudioSettings | null> {
  await ensureAudioSchema(db)
  const row = await db.prepare('SELECT settings FROM audio_projects WHERE project_id=?').bind(projectId).first<{ settings: string }>()
  return row ? sanitizeSettings(JSON.parse(row.settings)) : null
}
export async function putAudioSettings(db: DB, projectId: string, raw: unknown) {
  await ensureAudioSchema(db)
  const exists = await db.prepare('SELECT id FROM projects WHERE id=?').bind(projectId).first()
  if (!exists) throw new HttpError(404, 'not_found', 'ไม่พบโปรเจกต์ (บันทึกโปรเจกต์ก่อน)')
  const settings = sanitizeSettings(raw)
  await db
    .prepare('INSERT OR REPLACE INTO audio_projects (project_id,settings,updated) VALUES (?,?,?)')
    .bind(projectId, JSON.stringify(settings), new Date().toISOString())
    .run()
  return settings
}

export type { ProviderId }
export { providers }
