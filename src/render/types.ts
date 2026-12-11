import type { Production } from '../../shared/director'

/** ค่าส่งออกคงที่: 9:16, 720×1280, FPS 24/30/40/60 (48 kHz หารลงตัวทุกค่า ไม่มีเศษให้เสียงเหลื่อม) */
export const OUT = { width: 720, height: 1280, sampleRate: 48000, channels: 2, videoBps: 3_500_000, audioBps: 128_000 } as const
export const FPS_OPTIONS = [24, 30, 40, 60] as const
export type Fps = (typeof FPS_OPTIONS)[number]
export const DEFAULT_FPS: Fps = 30
/** งานที่สร้างก่อนมีตัวเลือกไม่มีค่า fps = 24 */
export const fpsOf = (j: { fps?: Fps }) => j.fps ?? 24
export const videoBpsFor = (fps: number) => Math.round(OUT.videoBps * Math.max(1, fps / 30))

export type Phase = 'prepare' | 'audio' | 'video' | 'mux' | 'done'
export type JobStatus = 'running' | 'paused' | 'interrupted' | 'done' | 'failed' | 'cancelled'
export type Mode = 'webcodecs' | 'realtime'

export interface SyncReport {
  ok: boolean
  measured: boolean // true = ตรวจจากตารางเวลาในไฟล์จริง, false = โหมดบันทึกสด (ซิงก์ตามนาฬิกาเสียงแต่ไม่ได้วัดจากไฟล์)
  frames: number
  videoSec: number
  audioSec: number
  driftMs: number
  peak: number
  warnings: string[]
}

export interface JobMeta {
  id: string
  title: string
  projectId: string
  status: JobStatus
  phase: Phase
  mode: Mode
  fps?: Fps
  progress: number // 0..1
  frame: number
  totalFrames: number
  nextSeg: number
  audioDone: boolean
  avcC?: string // base64
  aac?: string // base64
  audioDelay: number
  mime?: string
  fileName: string
  size?: number
  error?: string
  note?: string
  report?: SyncReport
  production: Production // สำเนาที่ใช้เรนเดอร์ (ทำต่อหลังรีเฟรชได้ ไม่แก้ Production ในโปรเจกต์)
  createdAt: number
  updatedAt: number
}

export interface StoredChunk {
  key: string
  jobId: string
  data: ArrayBuffer
  samples: { size: number; dur: number; key: boolean }[]
}

export interface Stats { fps: number; etaSec: number | null; phaseLabel: string }
