import { HttpError, guard, json, readJson } from '../../../server/lib'
import { voiceSynthesize } from '../../../server/audio'
import { today } from '../../../server/auth'

// POST /api/voice/synthesize — สร้างเสียง 1 บรรทัด มีโควตาตัวอักษรต่อผู้ใช้
export const onRequestPost = guard(async ({ request, env, user }, db) => {
  const body = await readJson(request, 2_000)
  const n = String((body as { text?: string }).text ?? JSON.stringify(body)).length
  const max = Number(env.TTS_USER_CHARS) || 5000
  const k = `${today()}:tts:${user!.id}`
  const admin = user!.plan === 'admin'
  if (!admin && (n > max || !(await db.prepare('INSERT INTO quota (k,count) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET count=count+excluded.count WHERE count+excluded.count <= ? RETURNING count').bind(k, n, max).first())))
    throw new HttpError(429, 'tts_daily_limit', 'ครบโควตาเสียงพากย์ของคุณวันนี้แล้ว')
  try {
    return json(await voiceSynthesize(env, db, body))
  } catch (e) {
    if (!admin) await db.prepare('UPDATE quota SET count=count-? WHERE k=?').bind(n, k).run()
    throw e
  }
})
