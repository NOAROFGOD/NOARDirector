import { HttpError, guard, json } from '../../../server/lib'

// สำรอง MP4 ขึ้น R2 แยกตามผู้ใช้
const key = (user: string, id: string) => {
  if (!/^r[a-z0-9]{6,20}$/.test(id)) throw new HttpError(400, 'bad_request', 'รหัสไฟล์ไม่ถูกต้อง')
  return `movies/${user}/${id}.mp4`
}
export const onRequestPut = guard(async ({ env, request, params, user }) => {
  if (!env.AUDIO) throw new HttpError(503, 'not_configured', 'ยังไม่ได้ผูก R2')
  const max = 90 * 1024 * 1024
  if (!(Number(request.headers.get('content-length')) <= max)) throw new HttpError(413, 'too_large', 'ไฟล์เกิน 90 MB')
  await env.AUDIO.put(key(user!.id, params.id), await request.arrayBuffer(), { httpMetadata: { contentType: 'video/mp4' } })
  return json({ ok: true })
})
export const onRequestGet = guard(async ({ env, params, user }) => {
  const o = await env.AUDIO?.get(key(user!.id, params.id))
  if (!o) throw new HttpError(404, 'not_found', 'ไม่พบไฟล์บน R2')
  return new Response(o.body, { headers: { 'Content-Type': 'video/mp4', 'Content-Disposition': `attachment; filename="${params.id}.mp4"`, 'Cache-Control': 'no-store' } })
})
