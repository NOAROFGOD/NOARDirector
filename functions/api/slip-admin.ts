import { guard, json, HttpError } from '../../server/lib'
import { ensureSlipSchema } from '../../server/slip'

export const onRequestGet = guard(async ({ request, user }, db) => {
  if (user!.plan !== 'admin') throw new HttpError(403, 'forbidden', 'เฉพาะผู้ดูแล')
  await ensureSlipSchema(db)
  const id = new URL(request.url).searchParams.get('id')
  if (id) return json(await db.prepare('SELECT image FROM slips WHERE id=?').bind(id).first())
  const { results } = await db.prepare("SELECT s.id,s.t,s.sender,s.amount,s.paid_at,s.plan,s.ref,s.status,s.reason,k.name FROM slips s LEFT JOIN keys k ON k.id=s.user ORDER BY s.t DESC LIMIT 100").bind().all()
  return json({ slips: results })
})

