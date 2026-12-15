import { guard, json, readJson } from '../../../server/lib'
import { voiceSynthesize } from '../../../server/audio'
import { today } from '../../../server/auth'

// POST /api/voice/synthesize — สร้างเสียง 1 บรรทัด ไม่จำกัดโควตา
export const onRequestPost = guard(async ({ request, env, user }, db) => {
  const body = await readJson(request, 2_000)
  const result = await voiceSynthesize(env, db, body)
  // นับเฉพาะตัวอักษรที่ถูกเรียก Provider จริง (เดิมนับล่วงหน้าและไม่คืนเมื่อเสียงมาจาก cache)
  if (user!.plan !== 'admin' && result.charged > 0)
    await db.prepare('INSERT INTO quota (k,count) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET count=count+excluded.count')
      .bind(`${today()}:tts:${user!.id}`, result.charged).run()
  return json(result)
})
