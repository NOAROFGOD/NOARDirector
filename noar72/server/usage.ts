// บันทึกการใช้ AI (Neurons) ทุกครั้งที่เรียก Workers AI สำหรับหน้า Admin
import type { Env } from './lib'
import { memoAsync } from './once'

type DB = NonNullable<Env['DB']>
export type AiKind = 'story' | 'story_failed' | 'questions' | 'visual_review'

export const ensureUsageSchema = memoAsync(async (db: DB) => {
  await db.prepare(
    'CREATE TABLE IF NOT EXISTS ai_usage (id TEXT PRIMARY KEY, t TEXT NOT NULL, day TEXT NOT NULL, user TEXT NOT NULL, kind TEXT NOT NULL, project TEXT, source TEXT, neurons REAL NOT NULL, steps TEXT)',
  ).run()
  await db.prepare('CREATE INDEX IF NOT EXISTS ai_usage_day ON ai_usage (day)').run()
})

/** บันทึกไม่สำเร็จไม่ทำให้คำขอหลักล้ม */
export async function logAi(db: DB, row: { user: string; kind: AiKind; neurons: number; project?: string; source?: string; steps?: unknown; day: string }) {
  if (!(row.neurons > 0)) return
  try {
    await ensureUsageSchema(db)
    await db.prepare('INSERT INTO ai_usage (id,t,day,user,kind,project,source,neurons,steps) VALUES (?,?,?,?,?,?,?,?,?)')
      .bind(crypto.randomUUID(), new Date().toISOString(), row.day, row.user, row.kind, row.project ?? null, row.source ?? 'ai',
        Math.round(row.neurons * 10) / 10, row.steps ? JSON.stringify(row.steps) : null)
      .run()
  } catch (e) {
    console.error('logAi', e)
  }
}

// ── เก็บคีย์ผู้ใช้แบบเข้ารหัส เพื่อให้ Admin กดคัดลอกได้ภายหลัง ──
// ใช้ AES-GCM กุญแจมาจาก ADMIN_KEY: ฐานข้อมูลรั่วอย่างเดียวถอดคีย์ไม่ได้ / เปลี่ยน ADMIN_KEY แล้วคีย์เดิมจะคัดลอกไม่ได้ (แต่ยังล็อกอินได้)
const vault = async (adminKey: string) =>
  crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`noar-keyvault:${adminKey}`)), 'AES-GCM', false, ['encrypt', 'decrypt'])
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u))
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

export async function sealKey(adminKey: string, key: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await vault(adminKey), new TextEncoder().encode(key)))
  return `v1.${b64(iv)}.${b64(ct)}`
}

export async function openKey(adminKey: string, sealed: string): Promise<string | null> {
  const [v, iv, ct] = sealed.split('.')
  if (v !== 'v1' || !iv || !ct) return null
  try {
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, await vault(adminKey), unb64(ct)))
  } catch {
    return null
  }
}
