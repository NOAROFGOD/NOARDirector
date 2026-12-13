import { cookie, sessionId, sha } from '../../server/auth'
import { json, type Ctx } from '../../server/lib'

export const onRequestPost = async ({ request, env }: Ctx) => {
  const sid = sessionId(request)
  if (sid && env.DB) await env.DB.prepare('DELETE FROM sessions WHERE id=?').bind(await sha(sid)).run().catch(() => {})
  const res = json({ ok: true })
  res.headers.set('Set-Cookie', cookie('', 0))
  return res
}
