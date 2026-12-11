// ตัวเรนเดอร์วิดีโอบนเบราว์เซอร์ (Phase 5)
//   เส้นทางหลัก  : WebCodecs (H.264 + AAC) -> ห่อ MP4 เอง   — เร็วกว่าเวลาจริงได้, หยุด/ทำต่อ/ยกเลิกได้, ทำต่อหลังรีเฟรชได้ (เก็บทีละ 2 วินาทีลง IndexedDB)
//   เส้นทางสำรอง : MediaRecorder บันทึกสดจาก canvas + เสียงที่มิกซ์แล้ว — ใช้เมื่อเบราว์เซอร์ไม่มี WebCodecs ครบ (เช่น Safari iOS รุ่นเก่า)
// ไม่เรียก AI/TTS เด็ดขาด: ใช้เฉพาะเสียงที่ถอดรหัสแล้วใน Tracks และ Production ที่ส่งเข้ามา
import type { Production } from '../../shared/director'
import type { Mix, Tracks } from '../audio/engine'
import { FrameSource } from './frames'
import { inspectMp4, layoutMp4, type ChunkMeta } from './mp4'
import { ctor, mixDown } from './mix'
import { ensureSpace, type RenderStore } from './store'
import { OUT, DEFAULT_FPS, fpsOf, videoBpsFor, type Fps, type JobMeta, type Mode, type Stats, type SyncReport } from './types'

export interface RenderInput {
  title: string
  projectId: string
  production: Production
  fps?: Fps
  tracks: Tracks
  mix: Mix
  missingVoices: number // บรรทัดที่ยังไม่มีเสียง (จะเงียบ ไม่เรียก AI สร้างให้)
}

// ───────────── ตรวจความสามารถของเครื่อง ─────────────
export interface Support { webcodecs: boolean; videoCodec?: string; realtime: boolean; realtimeMime?: string; why: string }

const AVC = ['avc1.4d0020', 'avc1.42001f', 'avc1.640020', 'avc1.640028', 'avc1.42002a', 'avc1.4d001f', 'avc1.42e01f']
const REC_MIMES = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']

const supportCache: Record<number, Promise<Support>> = {}
export function detectSupport(fps: number = DEFAULT_FPS): Promise<Support> {
  const tier = fps > 30 ? 60 : 30
  supportCache[tier] ??= (async (): Promise<Support> => {
    const w = globalThis as any
    let why = ''
    let videoCodec: string | undefined
    const parts = !!(w.VideoEncoder && w.AudioEncoder && w.VideoFrame && w.AudioData)
    if (!parts) why = 'เบราว์เซอร์นี้ยังไม่มี WebCodecs ครบทั้งภาพและเสียง'
    else if (!ctor()) why = 'เบราว์เซอร์นี้มิกซ์เสียงแบบออฟไลน์ไม่ได้'
    else {
      try {
        // ระดับ 3.1 (…1f) รับ 720p ได้ไม่เกิน 30 FPS
        for (const c of AVC.filter((x) => fps <= 30 || !x.endsWith('1f'))) {
          const r = await w.VideoEncoder.isConfigSupported({ codec: c, width: OUT.width, height: OUT.height, bitrate: videoBpsFor(fps), framerate: fps, avc: { format: 'avc' } })
          if (r.supported) { videoCodec = c; break }
        }
        if (!videoCodec) why = 'เครื่องนี้เข้ารหัสวิดีโอ H.264 ไม่ได้'
        else {
          const a = await w.AudioEncoder.isConfigSupported({ codec: 'mp4a.40.2', sampleRate: OUT.sampleRate, numberOfChannels: OUT.channels, bitrate: OUT.audioBps })
          if (!a.supported) { videoCodec = undefined; why = 'เครื่องนี้เข้ารหัสเสียง AAC ไม่ได้' }
        }
      } catch (e) {
        videoCodec = undefined
        why = 'ตรวจ WebCodecs ไม่สำเร็จ'
      }
    }
    const rec = !!(w.MediaRecorder && w.HTMLCanvasElement?.prototype.captureStream && (w.AudioContext || w.webkitAudioContext))
    const realtimeMime = rec ? REC_MIMES.find((m) => w.MediaRecorder.isTypeSupported?.(m)) : undefined
    return { webcodecs: !!videoCodec, videoCodec, realtime: rec && !!realtimeMime, realtimeMime, why }
  })()
  return supportCache[tier]!
}

// ───────────── ตัวควบคุม หยุด/ทำต่อ/ยกเลิก ─────────────
export class Cancelled extends Error { constructor() { super('ยกเลิกแล้ว') } }
export class Control {
  paused = false
  cancelled = false
  private waiters: (() => void)[] = []
  onPause: (p: boolean) => void = () => {}
  setPaused(p: boolean) {
    if (this.paused === p) return
    this.paused = p
    this.onPause(p)
    if (!p) this.flush()
  }
  cancel() { this.cancelled = true; this.flush() }
  private flush() { for (const w of this.waiters.splice(0)) w() }
  async gate() {
    while (this.paused && !this.cancelled) await new Promise<void>((ok) => this.waiters.push(ok))
    if (this.cancelled) throw new Cancelled()
  }
}

const mc = typeof MessageChannel !== 'undefined' ? new MessageChannel() : null
const yieldUI = () => new Promise<void>((ok) => {
  if (!mc) return void setTimeout(ok, 0)
  mc.port1.onmessage = () => ok()
  mc.port2.postMessage(0)
})
const sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms))
const b64 = (u: Uint8Array) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s) }
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
const cat = (parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let o = 0
  for (const p of parts) { out.set(p, o); o += p.length }
  return out
}

/** ความยาว encoder priming ของ AAC (sample) ที่ตัดออกด้วย edit list — ปรับตามที่วัดด้วยชุดทดสอบ */
export const AAC_PRIMING = 1024
class ResumeMismatch extends Error {}


// ───────────── เข้ารหัสเสียง AAC ─────────────
interface Packet { data: Uint8Array; ts: number }
async function encodeAac(L: Float32Array, R: Float32Array, ctrl: Control | null, onStep?: (f: number) => void): Promise<{ packets: Packet[]; asc: Uint8Array | null }> {
  const w = globalThis as any
  const packets: Packet[] = []
  let asc: Uint8Array | null = null
  let fail: unknown = null
  const enc = new w.AudioEncoder({
    output: (c: any, m?: any) => {
      const d = m?.decoderConfig?.description
      if (d && !asc) asc = new Uint8Array(d instanceof ArrayBuffer ? d.slice(0) : (d as ArrayBufferView).buffer.slice((d as ArrayBufferView).byteOffset, (d as ArrayBufferView).byteOffset + (d as ArrayBufferView).byteLength))
      const data = new Uint8Array(c.byteLength)
      c.copyTo(data)
      packets.push({ data, ts: c.timestamp })
    },
    error: (e: unknown) => { fail = e },
  })
  try {
    enc.configure({ codec: 'mp4a.40.2', sampleRate: OUT.sampleRate, numberOfChannels: OUT.channels, bitrate: OUT.audioBps })
    const STEP = 4800
    for (let o = 0; o < L.length; o += STEP) {
      if (fail) throw fail
      await ctrl?.gate()
      const n = Math.min(STEP, L.length - o)
      const buf = new Float32Array(n * 2)
      buf.set(L.subarray(o, o + n), 0)
      buf.set(R.subarray(o, o + n), n)
      const ad = new w.AudioData({ format: 'f32-planar', sampleRate: OUT.sampleRate, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((o * 1e6) / OUT.sampleRate), data: buf })
      enc.encode(ad)
      ad.close()
      while (enc.encodeQueueSize > 12) await sleep(4)
      if ((o / STEP) % 10 === 0) { onStep?.(o / L.length); await yieldUI() }
    }
    await enc.flush()
    if (fail) throw fail
  } finally {
    try { enc.close() } catch { /* ปิดไปแล้ว */ }
  }
  packets.sort((a, b) => a.ts - b.ts)
  return { packets, asc }
}

/** วัด priming ของตัวเข้ารหัส AAC ของเครื่องนี้จริง (เข้ารหัสเสียงทดสอบที่มีจังหวะ แล้วถอดกลับหาตำแหน่ง) — แต่ละเบราว์เซอร์/ระบบไม่เท่ากัน (เช่น 1024 หรือ 2112 sample) */
export async function measureAacDelay(): Promise<number | null> {
  const w = globalThis as any
  try {
    if (!w.AudioDecoder || !w.EncodedAudioChunk) return null
    const cfg = { codec: 'mp4a.40.2', sampleRate: OUT.sampleRate, numberOfChannels: OUT.channels }
    if (!(await w.AudioDecoder.isConfigSupported(cfg)).supported) return null
    const N = OUT.sampleRate
    const at = Math.round(N / 2)
    const L = new Float32Array(N)
    for (let k = 0; k < 48; k++) L[at + k] = k % 12 < 6 ? 0.9 : -0.9
    const { packets, asc } = await encodeAac(L, L.slice(), null)
    if (!packets.length || !asc) return null
    const pcm: Float32Array[] = []
    let fail: unknown = null
    const dec = new w.AudioDecoder({
      output: (ad: any) => { const f = new Float32Array(ad.numberOfFrames); ad.copyTo(f, { planeIndex: 0, format: 'f32-planar' }); pcm.push(f); ad.close() },
      error: (e: unknown) => { fail = e },
    })
    dec.configure({ ...cfg, description: asc })
    for (const p of packets) dec.decode(new w.EncodedAudioChunk({ type: 'key', timestamp: p.ts, data: p.data }))
    await dec.flush()
    dec.close()
    if (fail) return null
    const all = cat(pcm.map((f) => new Uint8Array(f.buffer)))
    const f32 = new Float32Array(all.buffer, all.byteOffset, all.byteLength / 4)
    const i = f32.findIndex((x) => Math.abs(x) > 0.25)
    const d = i - at
    return i >= 0 && d >= 0 && d <= 4096 ? d : null
  } catch (e) {
    console.warn('measureAacDelay', e)
    return null
  }
}

export interface Hooks {
  update(job: JobMeta, stats: Stats): void
}

export const frameCount = (p: Production, fps: number) => Math.max(1, Math.round(p.meta.duration * fps))
export const fileNameFor = (title: string) => (title.replace(/[^\p{L}\p{M}\p{N}_-]+/gu, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'noar-video') + '.mp4'

class Meter {
  private marks: { t: number; n: number }[] = []
  push(n: number) {
    const t = performance.now()
    this.marks.push({ t, n })
    while (this.marks.length > 2 && t - this.marks[0].t > 4000) this.marks.shift()
  }
  fps() {
    const a = this.marks[0]
    const b = this.marks[this.marks.length - 1]
    return a && b && b.t > a.t ? ((b.n - a.n) / (b.t - a.t)) * 1000 : 0
  }
}

// ───────────── เส้นทางหลัก ─────────────
export async function runWebCodecs(
  job: JobMeta, input: RenderInput | null, store: RenderStore, ctrl: Control, hooks: Hooks, codec: string,
): Promise<Blob> {
  const total = job.totalFrames
  const fps = fpsOf(job)
  const segFrames = fps * 2
  const seconds = total / fps
  const meter = new Meter()
  const emit = (label: string) => hooks.update({ ...job, updatedAt: Date.now() }, { fps: meter.fps(), etaSec: null, phaseLabel: label })
  const save = async () => { job.updatedAt = Date.now(); await store.putJob(job) }
  const warnings: string[] = []
  let peak = 0

  // ── 1) เสียง: มิกซ์ออฟไลน์ -> AAC -> เก็บลง IndexedDB (ครั้งเดียว) ──
  if (!job.audioDone) {
    if (!input) throw new Error('ต้องเปิดจาก Movie Studio เพื่อมิกซ์เสียงใหม่ (งานค้างหยุดก่อนเสียงเสร็จ)')
    job.phase = 'audio'
    job.progress = 0.01
    emit('มิกซ์เสียง')
    await save()
    await ctrl.gate()
    const mixed = await mixDown(input.tracks, input.mix, seconds, OUT.sampleRate, OUT.channels)
    peak = mixed.peak
    if (mixed.gain < 1) warnings.push('เสียงดังเกิน ระบบลดระดับรวมลงอัตโนมัติเพื่อกันเสียงแตก')
    if (mixed.voices.clipped) warnings.push(`เสียงพากย์ ${mixed.voices.clipped} บรรทัดยาวเกินความยาววิดีโอ ถูกตัดท้าย`)
    if (mixed.voices.overlaps) warnings.push(`เสียงพากย์ ${mixed.voices.overlaps} จุดซ้อนกัน (เปิด "จัดเวลาใหม่ตามเสียงจริง" ในแผงเสียงเพื่อแก้)`)
    await ctrl.gate()

    job.progress = 0.05
    emit('เข้ารหัสเสียง AAC')
    const [L, R] = mixed.channels
    const delay = await measureAacDelay()
    job.audioDelay = delay ?? AAC_PRIMING
    if (delay === null) warnings.push('วัดดีเลย์ของตัวเข้ารหัสเสียงไม่ได้ ใช้ค่ามาตรฐาน (อาจเหลื่อมไม่เกิน ~1 เฟรม)')
    const { packets, asc } = await encodeAac(L, R, ctrl, (f) => { job.progress = 0.05 + 0.05 * f; emit('เข้ารหัสเสียง AAC') })
    mixed.channels.length = 0 // คืนหน่วยความจำก้อนใหญ่
    if (!packets.length) throw new Error('เข้ารหัสเสียงไม่ได้ผลลัพธ์')
    packets.sort((a, b) => a.ts - b.ts)
    job.aac = b64(asc ?? Uint8Array.of(0x11, 0x90)) // 0x1190 = AAC-LC 48 kHz สเตอริโอ (สำรองถ้าเบราว์เซอร์ไม่ส่งมา)
    await store.putChunk({ key: `${job.id}:a`, jobId: job.id, data: cat(packets.map((p) => p.data)).buffer as ArrayBuffer, samples: packets.map((p) => ({ size: p.data.length, dur: 1024, key: true })) })
    job.audioDone = true
    job.note = warnings.join(' · ')
    job.report = { ok: true, measured: true, frames: total, videoSec: seconds, audioSec: 0, driftMs: 0, peak, warnings }
    await save()
  } else if (job.report) {
    peak = job.report.peak
    warnings.push(...job.report.warnings)
  }

  // ── 2) ภาพ: วาดเฟรม -> H.264 ทีละช่วง 2 วินาที เก็บลงที่เก็บทุกช่วง (autosave) ──
  job.phase = 'video'
  const fs = new FrameSource()
  const w = globalThis as any
  let fail: unknown = null
  let pending: { ts: number; key: boolean; data: Uint8Array }[] = []
  let enc: VideoEncoder | null = null
  try {
    await fs.init(job.production)
    if (fs.warn) warnings.push(fs.warn)
    const make = () => new w.VideoEncoder({
      output: (c: EncodedVideoChunk, m?: EncodedVideoChunkMetadata) => {
        const d = m?.decoderConfig?.description
        if (d) {
          const bytes = d instanceof ArrayBuffer ? new Uint8Array(d) : new Uint8Array((d as ArrayBufferView).buffer, (d as ArrayBufferView).byteOffset, (d as ArrayBufferView).byteLength)
          const s = b64(bytes)
          if (job.avcC && job.avcC !== s) fail = new ResumeMismatch()
          else job.avcC = s
        }
        const data = new Uint8Array(c.byteLength)
        c.copyTo(data)
        pending.push({ ts: c.timestamp, key: c.type === 'key', data })
      },
      error: (e: unknown) => { fail = e },
    }) as VideoEncoder
    enc = make()
    enc.configure({ codec, width: OUT.width, height: OUT.height, bitrate: videoBpsFor(fps), framerate: fps, avc: { format: 'avc' }, latencyMode: 'realtime' } as VideoEncoderConfig)

    const segs = Math.ceil(total / segFrames)
    const t0 = job.nextSeg * segFrames
    meter.push(t0)
    for (let seg = job.nextSeg; seg < segs; seg++) {
      const from = seg * segFrames
      const to = Math.min(total, from + segFrames)
      pending = []
      let lastYield = performance.now()
      for (let i = from; i < to; i++) {
        if (fail) throw fail
        await ctrl.gate()
        try { fs.draw(i, fps) } catch (e) { console.error('draw', i, e) } // เฟรมวาดพัง: ใช้ภาพเฟรมก่อนหน้าค้างไว้ ไม่ทำให้ทั้งงานล้ม
        const ts = Math.round((i * 1e6) / fps)
        const frame = new w.VideoFrame(fs.canvas, { timestamp: ts, duration: Math.round(((i + 1) * 1e6) / fps) - ts })
        enc.encode(frame, { keyFrame: i === from })
        frame.close()
        while (enc.encodeQueueSize > 6) { await sleep(2); if (fail) throw fail }
        if (performance.now() - lastYield > 24) { await yieldUI(); lastYield = performance.now() }
        if (i % 6 === 0) {
          job.frame = i
          job.progress = 0.1 + 0.85 * (i / total)
          meter.push(i)
          const f = meter.fps()
          hooks.update({ ...job }, { fps: f, etaSec: f > 0 ? (total - i) / f : null, phaseLabel: `วาดเฟรม ${i} / ${total}` })
        }
      }
      await enc.flush()
      if (fail) throw fail
      pending.sort((a, b) => a.ts - b.ts)
      // กันภาพเหลื่อม: ทุกเฟรมต้องออกครบและเวลาตรงกับที่ป้อน
      if (pending.length !== to - from) throw new Error(`เข้ารหัสภาพได้ ${pending.length} จาก ${to - from} เฟรม`)
      // บางเบราว์เซอร์ปัดเวลาคลาดเล็กน้อย: ยอมได้ไม่เกินครึ่งเฟรมแล้วตั้งกลับให้ตรง Timeline
      for (let k = 0; k < pending.length; k++) {
        const want = Math.round(((from + k) * 1e6) / fps)
        if (Math.abs(pending[k].ts - want) < 5e5 / fps) pending[k].ts = want
      }
      for (let k = 0; k < pending.length; k++) if (pending[k].ts !== Math.round(((from + k) * 1e6) / fps)) throw new Error('เวลาเฟรมที่เข้ารหัสไม่ตรง Timeline')
      await store.putChunk({
        key: `${job.id}:v:${String(seg).padStart(5, '0')}`, jobId: job.id, data: cat(pending.map((p) => p.data)).buffer as ArrayBuffer,
        samples: pending.map((p) => ({ size: p.data.length, dur: 1000, key: p.key })),
      })
      pending = []
      job.nextSeg = seg + 1
      job.frame = to
      job.progress = 0.1 + 0.85 * (to / total)
      await save() // autosave ทุกช่วง
    }
  } finally {
    try { enc?.close() } catch { /* ปิดไปแล้ว */ }
    fs.dispose()
  }

  // ── 3) ห่อเป็น MP4 + ตรวจซิงก์ ──
  job.phase = 'mux'
  job.progress = 0.96
  emit('รวมไฟล์ MP4')
  await ctrl.gate()
  const segs = Math.ceil(total / segFrames)
  const vChunks: { meta: ChunkMeta; data: Uint8Array }[] = []
  for (let s = 0; s < segs; s++) {
    const c = await store.getChunk(`${job.id}:v:${String(s).padStart(5, '0')}`)
    if (!c) throw new ResumeMismatch(`ไฟล์ชั่วคราวช่วงที่ ${s} หาย`)
    vChunks.push({ meta: { track: 0, samples: c.samples }, data: new Uint8Array(c.data) })
  }
  const a = await store.getChunk(`${job.id}:a`)
  if (!a || !job.avcC || !job.aac) throw new ResumeMismatch('ไฟล์เสียงชั่วคราวหาย')
  const aData = new Uint8Array(a.data)
  // สลับภาพ/เสียงเป็นช่วงๆ ตามเวลา เพื่อให้เล่นสตรีมได้ลื่นและเสียงไม่ห่างภาพ
  const order: { meta: ChunkMeta; data: Uint8Array }[] = []
  let ai = 0
  let aOff = 0
  for (let s = 0; s < segs; s++) {
    order.push(vChunks[s])
    const until = s === segs - 1 ? Infinity : ((s + 1) * segFrames) / fps
    const take: typeof a.samples = []
    let bytes = 0
    while (ai < a.samples.length && (ai * 1024) / OUT.sampleRate < until) { take.push(a.samples[ai]); bytes += a.samples[ai].size; ai++ }
    if (take.length) { order.push({ meta: { track: 1, samples: take }, data: aData.subarray(aOff, aOff + bytes) }); aOff += bytes }
  }
  const lay = layoutMp4({ width: OUT.width, height: OUT.height, fps: fps, avcC: unb64(job.avcC), aac: unb64(job.aac), sampleRate: OUT.sampleRate, channels: OUT.channels, audioDelay: job.audioDelay }, order.map((o) => o.meta))
  const blob = new Blob([lay.head as BlobPart, ...order.map((o) => o.data as BlobPart)], { type: 'video/mp4' })

  const info = inspectMp4(lay.head.buffer.slice(lay.head.byteOffset, lay.head.byteOffset + lay.head.byteLength) as ArrayBuffer)
  const [v, au] = info.tracks
  const audioSec = (au.duration - job.audioDelay) / OUT.sampleRate
  const videoSec = v.seconds
  const driftMs = Math.abs(Math.min(audioSec, info.movieSeconds) - videoSec) * 1000
  const problems: string[] = []
  if (v.samples !== total) problems.push(`จำนวนเฟรมไม่ตรง (${v.samples}/${total})`)
  if (blob.size !== lay.head.length + lay.mdatBytes) problems.push('ขนาดไฟล์ไม่ตรงตาราง')
  if (v.sizes + au.sizes !== lay.mdatBytes) problems.push('ตารางตัวอย่างไม่ตรงข้อมูล')
  if (driftMs > 1000 / fps) problems.push(`เสียงกับภาพเหลื่อม ${driftMs.toFixed(0)} มิลลิวินาที`)
  const report: SyncReport = { ok: problems.length === 0, measured: true, frames: total, videoSec, audioSec, driftMs, peak, warnings: [...warnings, ...problems] }
  job.report = report
  if (problems.length) throw new Error('ตรวจไฟล์ไม่ผ่าน: ' + problems.join(', '))
  job.size = blob.size
  job.mime = 'video/mp4'
  return blob
}

// ───────────── เส้นทางสำรอง (บันทึกสดด้วย MediaRecorder) ─────────────
export async function runRealtime(
  job: JobMeta, input: RenderInput, ctrl: Control, hooks: Hooks, mime: string, gestureCtx: AudioContext | null,
): Promise<Blob> {
  const w = globalThis as any
  const total = job.totalFrames
  const fps = fpsOf(job)
  const seconds = total / fps
  job.phase = 'audio'
  hooks.update({ ...job }, { fps: 0, etaSec: null, phaseLabel: 'มิกซ์เสียง' })
  const mixed = await mixDown(input.tracks, input.mix, seconds, OUT.sampleRate, OUT.channels)
  const warnings = mixed.gain < 1 ? ['เสียงดังเกิน ระบบลดระดับรวมลงอัตโนมัติ'] : []
  await ctrl.gate()

  const fs = new FrameSource()
  const ac: AudioContext = gestureCtx ?? new (w.AudioContext || w.webkitAudioContext)()
  let src: AudioBufferSourceNode | null = null
  try {
    await fs.init(job.production)
    if (fs.warn) warnings.push(fs.warn)
    await ac.resume().catch(() => {})
    const buf = ac.createBuffer(OUT.channels, mixed.channels[0].length, OUT.sampleRate)
    mixed.channels.forEach((c, i) => buf.copyToChannel(c as any, i))
    mixed.channels.length = 0
    const dest = ac.createMediaStreamDestination()
    src = ac.createBufferSource()
    src.buffer = buf
    src.connect(dest)
    const stream: MediaStream = fs.canvas.captureStream(fps)
    dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t))
    const rec: MediaRecorder = new w.MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: videoBpsFor(fps), audioBitsPerSecond: OUT.audioBps })
    const parts: Blob[] = []
    let recError: unknown = null
    rec.ondataavailable = (e: BlobEvent) => { if (e.data.size) parts.push(e.data) }
    rec.onerror = (e: Event) => { recError = (e as any).error ?? new Error('บันทึกวิดีโอผิดพลาด') }
    const stopped = new Promise<void>((ok) => { rec.onstop = () => ok() })
    ctrl.onPause = (p) => {
      try { if (p) { rec.pause(); ac.suspend() } else { ac.resume(); rec.resume() } } catch (e) { console.error(e) }
    }

    job.phase = 'video'
    fs.draw(0, fps)
    rec.start(1000)
    const start = ac.currentTime + 0.15
    src.start(start)
    const meter = new Meter()
    let last = -1
    await new Promise<void>((ok, no) => {
      const tick = () => {
        try {
          if (ctrl.cancelled) return no(new Cancelled())
          if (recError) return no(recError)
          const t = ac.currentTime - start // นาฬิกาเสียงเป็นตัวตั้ง ภาพวาดตามเสียง
          const n = Math.min(total - 1, Math.floor(t * fps))
          if (t >= 0 && n !== last) {
            try { fs.draw(n, fps) } catch (e) { console.error('draw', n, e) }
            last = n
            meter.push(n)
            job.frame = n
            job.progress = Math.min(0.97, 0.05 + 0.92 * (n / total))
            hooks.update({ ...job }, { fps: meter.fps(), etaSec: seconds - t, phaseLabel: `บันทึกสด ${Math.max(0, t).toFixed(0)} / ${seconds.toFixed(0)} วินาที` })
          }
          if (t >= seconds + 0.1) return ok()
          requestAnimationFrame(tick)
        } catch (e) { no(e) }
      }
      requestAnimationFrame(tick)
    })
    if (rec.state !== 'inactive') rec.stop()
    await stopped
    if (recError) throw recError
    const blob = new Blob(parts, { type: mime.split(';')[0] })
    if (!blob.size) throw new Error('ไม่ได้ข้อมูลวิดีโอ')
    job.size = blob.size
    job.mime = blob.type
    if (!/avc1|h264/i.test(rec.mimeType || '')) warnings.push('โหมดสำรองบันทึกด้วยโคเดกที่ไม่ใช่ H.264 ไฟล์เปิดได้ในคอมพิวเตอร์/Android แต่ iPhone หรือแอปแต่งคลิปบางตัวอาจเปิดไม่ได้')
    job.report = { ok: true, measured: false, frames: total, videoSec: seconds, audioSec: seconds, driftMs: 0, peak: mixed.peak, warnings }
    return blob
  } finally {
    ctrl.onPause = () => {}
    try { src?.stop() } catch { /* ยังไม่เริ่มหรือจบแล้ว */ }
    fs.dispose()
    if (!gestureCtx) ac.close().catch(() => {})
  }
}

export const modeOf = (s: Support): Mode | null => (s.webcodecs ? 'webcodecs' : s.realtime ? 'realtime' : null)
export { ResumeMismatch, ensureSpace }
