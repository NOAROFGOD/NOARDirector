// เรียก Backend เสียง (Secret ของผู้ให้บริการอยู่ฝั่ง Backend เท่านั้น หน้าเว็บส่งแค่รหัสเข้าสตูดิโอ)
import { authHeaders, call } from '../api'
import type { AudioSettings, LineRequest, ProviderId, VoiceInfo } from '../../shared/audio'

export interface ProviderState { id: ProviderId; label: string; configured: boolean; voices: VoiceInfo[] }
export interface VoiceConfig { providers: ProviderState[]; default: ProviderId | null; storage: boolean; quota: { chars: number; limit: number } }
export interface LookupRow { hash: string; provider: ProviderId; ready: boolean; duration: number | null }
export interface SynthResult { hash: string; cached: boolean; duration: number; bytes: number; charged: number }

export const getVoiceConfig = () => call<VoiceConfig>('/api/voice/config')
export const lookupLines = (lines: LineRequest[]) => call<{ lines: LookupRow[] }>('/api/voice/lookup', 'POST', { lines })
export const synthesizeLine = (line: LineRequest) => call<SynthResult>('/api/voice/synthesize', 'POST', line)
export const loadAudioSettings = (projectId: string) => call<{ settings: AudioSettings | null }>(`/api/projects/${projectId}/audio`)
export const saveAudioSettings = (projectId: string, s: AudioSettings) =>
  call<{ settings: AudioSettings }>(`/api/projects/${projectId}/audio`, 'PUT', s)

/** ดึงไฟล์เสียงจาก R2 ผ่าน Backend (ต้องมีรหัสสตูดิโอ) */
export async function fetchAudio(hash: string): Promise<ArrayBuffer> {
  let res: Response
  try {
    res = await fetch(`/api/voice/audio/${hash}`, { headers: authHeaders(), signal: AbortSignal.timeout(30_000) })
  } catch {
    throw new Error('ดาวน์โหลดไฟล์เสียงไม่ได้')
  }
  if (!res.ok) throw new Error(res.status === 404 ? 'ไม่พบไฟล์เสียง' : `ดาวน์โหลดไฟล์เสียงไม่ได้ (${res.status})`)
  return res.arrayBuffer()
}
