// สัญญากลางของ Provider Adapter: เพิ่มผู้ให้บริการใหม่ = เขียนไฟล์ใหม่ 1 ไฟล์ + ลงทะเบียนใน index.ts
import type { Prosody, ProviderId } from '../../shared/audio'
import { HttpError } from '../lib'

export interface TtsEnv {
  AZURE_SPEECH_KEY?: string
  AZURE_SPEECH_REGION?: string
  GOOGLE_TTS_API_KEY?: string
  ELEVENLABS_API_KEY?: string
  ELEVENLABS_MODEL?: string
  ELEVENLABS_VOICES?: string // JSON: [{"id","name","gender"}] เสียงจากไลบรารีของคุณ
  GEMINI_API_KEY?: string
  GEMINI_TTS_MODEL?: string
  TTS_ALLOW_MOCK?: string
}

export interface TtsRequest {
  voice: string // รหัสเสียงของผู้ให้บริการนั้น (ไม่มี prefix)
  parts: string[] // ข้อความแบ่งท่อน (หยุดพักระหว่างท่อน)
  prosody: Prosody
  signal: AbortSignal
}
export interface TtsResult { audio: ArrayBuffer; mime: string; duration: number }

export interface TtsProvider {
  id: ProviderId
  /** ชื่อตัวแปร Secret ที่ยังขาด (ว่าง = พร้อมใช้) */
  missing(env: TtsEnv): string[]
  synthesize(req: TtsRequest, env: TtsEnv): Promise<TtsResult>
}

/** เป็น HttpError ด้วย จึงถูกแปลงเป็น JSON error ที่ guard() ของทุก endpoint โดยอัตโนมัติ */
export class TtsError extends HttpError {}

/** แปลงสถานะ HTTP ของผู้ให้บริการเป็นข้อผิดพลาดที่ผู้ใช้เข้าใจ โดยไม่ส่งเนื้อหาตอบกลับดิบ/คีย์ออกไป */
export function providerHttpError(name: string, status: number): TtsError {
  if (status === 401 || status === 403) return new TtsError(502, 'tts_auth', `${name}: API Key ไม่ถูกต้องหรือไม่มีสิทธิ์ (ตรวจ Secret ฝั่ง Backend)`)
  if (status === 429) return new TtsError(503, 'tts_rate_limited', `${name}: ใช้งานเกินโควตาของผู้ให้บริการ ลองใหม่ภายหลัง`)
  if (status === 400 || status === 404 || status === 422) return new TtsError(502, 'tts_rejected', `${name}: ปฏิเสธคำขอ (ตรวจรหัสเสียงว่ามีจริงและรองรับภาษาไทย)`)
  return new TtsError(502, 'tts_unavailable', `${name}: บริการเสียงไม่พร้อมชั่วคราว (HTTP ${status})`)
}

export async function timedFetch(name: string, url: string, init: RequestInit, signal: AbortSignal): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal })
  } catch (e) {
    if (signal.aborted) throw new TtsError(504, 'tts_timeout', `${name}: ตอบช้าเกินกำหนด`)
    throw new TtsError(502, 'tts_unavailable', `${name}: เชื่อมต่อบริการเสียงไม่ได้`)
  }
}

export const xml = (s: string) => s.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]!)

/** ความยาว WAV 16-bit mono ที่มีหัวไฟล์ 44 ไบต์ */
export const wavSeconds = (bytes: number, sampleRate: number) => Math.max(0, bytes - 44) / (sampleRate * 2)
export const cbrSeconds = (bytes: number, kbps: number) => (bytes * 8) / (kbps * 1000)
