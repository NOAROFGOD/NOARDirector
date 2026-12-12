import { guard, json, readJson } from '../../../server/lib'
import { voiceSynthesize } from '../../../server/audio'
import { today } from '../../../server/auth'

// POST /api/voice/synthesize — สร้างเสียง 1 บรรทัด ไม่จำกัดโควตา
export const onRequestPost = guard(async ({ request, env, user }, db) => {
  const body = await readJson(request, 2_000)
  const n = String((body as { text?: string }).text ?? JSON.stringify(body)).length
  const k = `${today()}:tts:${user!.id}`
  const admin = user!.plan === 'admin'
  if (!admin) await db.prepare('INSERT INTO quota (k,count) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET count=count+excluded.count').bind(k, n).run()
  try {
    return json(await voiceSynthesize(env, db, body))
  } catch (e) {
    if (!admin) await db.prepare('UPDATE quota SET count=count-? WHERE k=?').bind(n, k).run()
    throw e
  }
})
