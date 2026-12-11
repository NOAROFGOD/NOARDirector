import { guard } from '../../../../server/lib'
import { voiceAudio } from '../../../../server/audio'

// GET /api/voice/audio/:hash — สตรีมไฟล์เสียงจาก R2
export const onRequestGet = guard(async ({ env, params }, db) => voiceAudio(env, db, params.hash))
