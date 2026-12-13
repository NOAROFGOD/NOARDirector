import { buildProduction, parseRequest } from '../../../shared/director'
import { HttpError, guard, json, readJson, saveProject } from '../../../server/lib'

const validId = (id: string) => {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new HttpError(400, 'bad_request', 'รหัสโปรเจกต์ไม่ถูกต้อง')
  return id
}

export const onRequestGet = guard(async ({ params }, db) => {
  const row = await db.prepare('SELECT data FROM projects WHERE id=?').bind(validId(params.id)).first<{ data: string }>()
  if (!row) throw new HttpError(404, 'not_found', 'ไม่พบโปรเจกต์')
  return json({ id: params.id, production: JSON.parse(row.data) })
})

// บันทึกการแก้ไข: รับ plan แล้วสร้าง Production ใหม่ที่ฝั่งเซิร์ฟเวอร์ (ไม่เชื่อ timeline จาก client)
export const onRequestPut = guard(async ({ params, request }, db) => {
  const id = validId(params.id)
  const body = (await readJson(request)) as { meta?: unknown; plan?: unknown }
  const req = parseRequest(body?.meta)
  const { production, warnings } = buildProduction(body?.plan, req, req.source === 'user' ? 1 : 4)
  // ค่าใช้จ่าย AI ของเรื่องมาจากเซิร์ฟเวอร์เท่านั้น (ไม่เชื่อค่าจาก client) — คงของเดิมไว้
  const old = await db.prepare('SELECT data FROM projects WHERE id=?').bind(id).first<{ data: string }>()
  try {
    const prev = old && JSON.parse(old.data)
    if (prev?.vector) production.vector = prev.vector
    const neurons = prev?.meta?.neurons
    if (neurons) production.meta.neurons = neurons
  } catch { /* ข้อมูลเก่าอ่านไม่ได้ ข้ามไป */ }
  await saveProject(db, id, production)
  return json({ id, production, warnings })
})

export const onRequestDelete = guard(async ({ params }, db) => {
  await db.prepare('DELETE FROM projects WHERE id=?').bind(validId(params.id)).run()
  return json({ ok: true })
})
