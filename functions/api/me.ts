import { guard, json } from '../../server/lib'
import { readBoost, today } from '../../server/auth'

// GET /api/me — ข้อมูลทั้งหมดของผู้ที่ล็อกอินอยู่ (เห็นเฉพาะของตัวเอง)
export const onRequestGet = guard(async ({ user, env }, db) => {
  const u = user!
  const admin = u.plan === 'admin'
  const boost = await readBoost(db, u)
  const used = async (kind: string) =>
    (await db.prepare('SELECT count FROM quota WHERE k=?').bind(kind === 'tts' ? `${today()}:tts:${u.id}` : `${today()}:${kind}:u:${u.id}`).first<{ count: number }>())?.count ?? 0
  const row = admin ? null : await db.prepare('SELECT hint,created,activated FROM keys WHERE id=?').bind(u.id).first<{ hint: string | null; created: string | null; activated: string | null }>()
  const { results: notices } = await db
    .prepare('SELECT id,t,title,text,level FROM notices WHERE target=? OR target=? ORDER BY t DESC LIMIT 20')
    .bind('all', u.id)
    .all()
  const daily = u.plan === 'free' ? 3 : u.quota
  return json({
    boost,
    name: u.name,
    plan: u.plan,
    hint: row?.hint ?? null,
    created: row?.created ?? null,
    activated: row?.activated ?? null,
    expires: u.expires,
    today: today(),
    usage: {
      clip: { used: await used('clip'), limit: admin ? null : daily },
      ai: { used: await used('ai'), limit: admin ? null : daily },
      tts: { used: await used('tts'), limit: admin ? null : Number(env.TTS_USER_CHARS) || 5000 },
    },
    notices,
  })
})
