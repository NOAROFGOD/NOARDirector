import { buildProduction, parseRequest } from '../../../shared/director'
import { HttpError, guard, json, readJson, saveProject, saveProjectIfUnchanged, createProjectSnapshot } from '../../../server/lib'
import { auditProduction } from '../../../shared/production-audit'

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
    if (prev?.directorPackage) production.directorPackage = prev.directorPackage
    const neurons = prev?.meta?.neurons
    if (neurons) production.meta.neurons = neurons
    if (prev?.meta?.direction) production.meta.direction = prev.meta.direction
    if (prev?.meta?.quality) {
      const oldScript = JSON.stringify(prev?.plan?.shots?.map((s: any) => s.say) ?? [])
      const newScript = JSON.stringify(production.plan?.shots?.map((s: any) => s.say) ?? [])
      const sameScript = oldScript === newScript
      production.meta.quality = {
        ...prev.meta.quality,
        ...(sameScript ? {} : { score: undefined, issues: [], notes: ['บทเปลี่ยนหลังการตรวจภาพล่าสุด กรุณาตรวจ Pixel QA และ Muse Vision ใหม่'] }),
        rasterAudit: sameScript ? !!prev.meta.quality.rasterAudit : false,
      }
    }
    production.meta.audit = auditProduction(production)
  } catch { /* ข้อมูลเก่าอ่านไม่ได้ ข้ามไป */ }
  if (old?.data) {
    await createProjectSnapshot(db, id, old.data, 'ก่อนบันทึกการแก้ไข')
    await saveProjectIfUnchanged(db, id, old.data, production)
  } else {
    await saveProject(db, id, production)
  }
  return json({ id, production, warnings })
})

export const onRequestDelete = guard(async ({ params }, db) => {
  const id = validId(params.id)
  await db.prepare('DELETE FROM projects WHERE id=?').bind(id).run()
  // ล้างข้อมูลที่ผูกกับโปรเจกต์ (เดิมค้างในฐานข้อมูลตลอดไป)
  await db.prepare('DELETE FROM owners WHERE project=?').bind(id).run()
  await db.prepare('DELETE FROM project_versions WHERE project_id=?').bind(id).run()
  await db.prepare('DELETE FROM audio_projects WHERE project_id=?').bind(id).run().catch(() => { /* ยังไม่เคยใช้ระบบเสียง */ })
  return json({ ok: true })
})
