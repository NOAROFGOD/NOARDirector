import { HttpError, guard, json, readJson, saveProjectIfUnchanged, createProjectSnapshot } from '../../../../server/lib'

const validId = (id: string) => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(400, 'bad_request', 'รหัสโปรเจกต์ไม่ถูกต้อง')
  return id
}

/** GET /api/projects/:id/versions — metadata only; project payload stays server-side. */
export const onRequestGet = guard(async ({ params }, db) => {
  const id = validId(params.id)
  const result = await db.prepare(
    'SELECT id,created_at,reason,title FROM project_versions WHERE project_id=? ORDER BY created_at DESC, id DESC LIMIT 30',
  ).bind(id).all<{ id: string; created_at: string; reason: string; title: string }>()
  return json({ versions: result.results ?? [] })
})

/** POST /api/projects/:id/versions — restore a selected snapshot with a safety snapshot of current state. */
export const onRequestPost = guard(async ({ params, request }, db) => {
  const id = validId(params.id)
  const body = await readJson(request, 2_000) as { snapshotId?: unknown; action?: unknown }
  if (body?.action === 'snapshot') {
    const current = await db.prepare('SELECT data FROM projects WHERE id=?').bind(id).first<{ data: string }>()
    if (!current) throw new HttpError(404, 'not_found', 'ไม่พบโปรเจกต์')
    const snapshotId = await createProjectSnapshot(db, id, current.data, 'สำรองเวอร์ชันด้วยตนเอง')
    return json({ ok: true, snapshotId })
  }
  if (typeof body?.snapshotId !== 'string' || body.snapshotId.length > 64)
    throw new HttpError(400, 'bad_request', 'ไม่ได้ระบุเวอร์ชันที่ต้องการกู้คืน')
  const [current, target] = await Promise.all([
    db.prepare('SELECT data FROM projects WHERE id=?').bind(id).first<{ data: string }>(),
    db.prepare('SELECT data FROM project_versions WHERE id=? AND project_id=?').bind(body.snapshotId, id).first<{ data: string }>(),
  ])
  if (!current || !target) throw new HttpError(404, 'version_not_found', 'ไม่พบโปรเจกต์หรือเวอร์ชันที่เลือก')
  let production: any
  try { production = JSON.parse(target.data) } catch { throw new HttpError(500, 'corrupt_version', 'ข้อมูลเวอร์ชันนี้เสียหาย') }
  if (!production?.plan || !Array.isArray(production?.timeline))
    throw new HttpError(409, 'invalid_version', 'เวอร์ชันนี้ไม่ใช่รูปแบบโปรเจกต์ที่กู้คืนได้')
  await createProjectSnapshot(db, id, current.data, 'ก่อนกู้คืนเวอร์ชัน')
  await saveProjectIfUnchanged(db, id, current.data, production)
  return json({ ok: true, id, production, restoredSnapshotId: body.snapshotId })
})
