import { guard, json, readJson } from '../../../server/lib'
import { voiceLookup } from '../../../server/audio'

// POST /api/voice/lookup — ตรวจ cache ล่วงหน้า ไม่เรียก AI
export const onRequestPost = guard(async ({ request }, db) => json(await voiceLookup(db, await readJson(request, 40_000))))
