import { guard, json } from '../../../server/lib'
import { voiceConfig } from '../../../server/audio'

// GET /api/voice/config — บอกว่า Provider ไหนพร้อม (ไม่ส่ง Secret) พร้อมรายการเสียงและโควตา
export const onRequestGet = guard(async ({ env }, db) => json(await voiceConfig(env, db)))
