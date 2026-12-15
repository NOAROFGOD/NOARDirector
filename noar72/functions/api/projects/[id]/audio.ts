import { HttpError, guard, json, readJson } from '../../../../server/lib'
import { getAudioSettings, putAudioSettings } from '../../../../server/audio'

const validId = (id: string) => {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new HttpError(400, 'bad_request', 'รหัสโปรเจกต์ไม่ถูกต้อง')
  return id
}

// ตั้งค่าเสียงแยกจาก Production JSON (ไม่แตะ Schema)
export const onRequestGet = guard(async ({ params }, db) => json({ settings: await getAudioSettings(db, validId(params.id)) }))
export const onRequestPut = guard(async ({ params, request }, db) =>
  json({ settings: await putAudioSettings(db, validId(params.id), await readJson(request, 20_000)) }),
)
