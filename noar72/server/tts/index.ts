import { PROVIDER_IDS, type ProviderId } from '../../shared/audio'
import { azure } from './azure'
import { elevenlabs } from './elevenlabs'
import { gemini } from './gemini'
import { google } from './google'
import { mock } from './mock'
import { TtsError, type TtsEnv, type TtsProvider } from './types'

export { TtsError, type TtsEnv, type TtsProvider } from './types'

/** ทะเบียน Provider — เปลี่ยน/เพิ่มผู้ให้บริการที่นี่ที่เดียว */
export const providers: Record<ProviderId, TtsProvider> = { azure, google, elevenlabs, gemini, mock }

export const isReady = (id: ProviderId, env: TtsEnv) => providers[id].missing(env).length === 0

/** Provider เริ่มต้น: ตาม TTS_PROVIDER ถ้าพร้อม ไม่งั้นตัวแรกที่ตั้งค่าครบ (ไม่นับ mock) */
export function defaultProvider(env: TtsEnv & { TTS_PROVIDER?: string }): ProviderId | null {
  const want = env.TTS_PROVIDER as ProviderId | undefined
  if (want && PROVIDER_IDS.includes(want) && isReady(want, env)) return want
  return PROVIDER_IDS.find((id) => id !== 'mock' && isReady(id, env)) ?? (isReady('mock', env) ? 'mock' : null)
}

export function requireProvider(id: ProviderId, env: TtsEnv): TtsProvider {
  const p = providers[id]
  const missing = p.missing(env)
  if (missing.length)
    throw new TtsError(503, 'tts_not_configured', `ยังไม่ได้ตั้งค่าบริการเสียง ${id}: ขาด ${missing.join(', ')} (ตั้งเป็น Secret ฝั่ง Backend)`)
  return p
}
