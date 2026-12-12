import { call } from '../api'
// ตัวจัดการงานเรนเดอร์ (singleton): งานเดินต่อแม้ผู้ใช้เปลี่ยนหน้า, หยุด/ทำต่อ/ยกเลิก, autosave, ทำต่อหลังรีเฟรช
import { useSyncExternalStore } from 'react'
import { Cancelled, Control, ResumeMismatch, AAC_PRIMING, detectSupport, ensureSpace, fileNameFor, frameCount, modeOf, runRealtime, runWebCodecs, type RenderInput, type Support } from './renderer'
import { needsTranscode, transcodeToMp4 } from './ffmpegFallback'
import { getStore, type RenderStore } from './store'
import { verifyExport } from './verify'
import { OUT, DEFAULT_FPS, fpsOf, videoBpsFor, type JobMeta, type Stats } from './types'

export interface ServiceState { job: JobMeta | null; stats: Stats | null; paused: boolean; persistent: boolean }
const IDLE: ServiceState = { job: null, stats: null, paused: false, persistent: true }

const isMobile = () => typeof navigator !== 'undefined' && (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))
const friendly = (e: unknown) => {
  const m = e instanceof Error ? e.message : String(e)
  if (/quota/i.test(m)) return 'พื้นที่เก็บไฟล์ชั่วคราวในเครื่องเต็ม ลบงานเก่าใน Render Center แล้วลองใหม่'
  return m || 'เรนเดอร์ไม่สำเร็จ'
}

class RenderService {
  private state: ServiceState = IDLE
  private ctrl: Control | null = null
  private listeners = new Set<() => void>()
  private auto = false
  private lock: { release(): Promise<void> } | null = null
  readonly blobs = new Map<string, Blob>() // ไฟล์ที่เพิ่งเสร็จในแท็บนี้ (ดาวน์โหลดได้ทันที ไม่ต้องอ่านจาก IndexedDB)

  constructor() {
    if (typeof document === 'undefined') return
    document.addEventListener('visibilitychange', () => {
      if (!this.ctrl || !this.state.job) return
      if (document.hidden && isMobile() && !this.ctrl.paused) {
        // มือถือจะแช่แข็งแท็บที่อยู่เบื้องหลัง: หยุดเองอย่างเป็นระเบียบ แล้วทำต่อให้เมื่อกลับมา
        this.auto = true
        this.pause()
      } else if (!document.hidden && this.auto) {
        this.auto = false
        this.resume()
        this.holdScreen()
      }
    })
    window.addEventListener('beforeunload', (e) => {
      if (this.ctrl && this.state.job && !this.ctrl.cancelled) { e.preventDefault(); e.returnValue = '' }
    })
  }

  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn) } }
  snapshot = () => this.state
  private set(s: ServiceState) { this.state = s; for (const l of this.listeners) l() }
  get busy() { return !!this.ctrl }

  private async holdScreen() {
    try { this.lock = (await (navigator as any).wakeLock?.request('screen')) ?? null } catch { this.lock = null }
  }
  private releaseScreen() { this.lock?.release().catch(() => {}); this.lock = null }

  private update = (job: JobMeta, stats: Stats) => {
    if (!this.ctrl) return
    job.status = this.ctrl.paused ? 'paused' : 'running'
    this.set({ ...this.state, job, stats, paused: this.ctrl.paused })
  }

  async supportInfo(): Promise<Support> { return detectSupport() }

  /** เรียกจากตัวจัดการคลิกโดยตรง (iOS ต้องปลดล็อกเสียงในจังหวะที่ผู้ใช้กด) */
  async start(input: RenderInput): Promise<void> {
    if (this.ctrl) throw new Error('มีงานเรนเดอร์กำลังทำอยู่ รอให้เสร็จหรือยกเลิกก่อน')
    let gesture: AudioContext | null = null
    try {
      const C = (window as any).AudioContext || (window as any).webkitAudioContext
      if (C) { gesture = new C(); gesture!.resume().catch(() => {}) }
    } catch { gesture = null }
    const store = await getStore()
    const sup = await detectSupport(input.fps ?? DEFAULT_FPS)
    const mode = modeOf(sup)
    if (!mode) { gesture?.close().catch(() => {}); throw new Error('เบราว์เซอร์นี้ส่งออกวิดีโอไม่ได้ (ไม่มีทั้ง WebCodecs และ MediaRecorder) ลองใช้ Chrome, Edge หรือ Safari รุ่นใหม่') }
    const fps = input.fps ?? DEFAULT_FPS
    const frames = frameCount(input.production, fps)
    const seconds = frames / fps
    if (mode === 'webcodecs') {
      const sp = await ensureSpace((seconds * (videoBpsFor(fps) + OUT.audioBps)) / 8 * 2.5)
      if (!sp.ok) { gesture?.close().catch(() => {}); throw new Error('พื้นที่ว่างในเครื่องไม่พอสำหรับไฟล์ชั่วคราว ลบไฟล์หรืองานเก่าแล้วลองใหม่') }
    }
    try { await call('/api/clips', 'POST') } catch (e) { gesture?.close().catch(() => {}); throw e }
    const now = Date.now()
    const job: JobMeta = {
      id: 'r' + now.toString(36) + Math.random().toString(36).slice(2, 6), title: input.title, projectId: input.projectId,
      status: 'running', phase: 'prepare', mode, fps, progress: 0, frame: 0, totalFrames: frames, nextSeg: 0, audioDone: false,
      audioDelay: AAC_PRIMING, fileName: fileNameFor(input.title), production: JSON.parse(JSON.stringify(input.production)),
      createdAt: now, updatedAt: now,
    }
    await store.putJob(job)
    void this.run(job, input, store, sup, gesture)
  }

  /** ทำงานค้างต่อ (หลังรีเฟรช/ปิดแท็บ/ล้ม) — ข้ามช่วงที่เก็บไว้แล้ว ไม่วาด/เข้ารหัสซ้ำ */
  async resumeJob(id: string, input?: RenderInput): Promise<void> {
    if (this.ctrl) throw new Error('มีงานเรนเดอร์กำลังทำอยู่ รอให้เสร็จหรือยกเลิกก่อน')
    const store = await getStore()
    const job = await store.getJob(id)
    if (!job) throw new Error('ไม่พบงานนี้แล้ว')
    if (job.status === 'done') return
    if (job.mode !== 'webcodecs') throw new Error('งานที่บันทึกสดทำต่อไม่ได้ ต้องเริ่มใหม่จาก Movie Studio')
    if (!job.audioDone && !input) throw new Error('งานนี้หยุดก่อนมิกซ์เสียงเสร็จ เปิด Movie Studio แล้วกดส่งออกใหม่')
    const sup = await detectSupport(fpsOf(job))
    if (!sup.webcodecs) throw new Error('เครื่อง/เบราว์เซอร์นี้เข้ารหัสวิดีโอไม่ได้ ทำต่อไม่ได้')
    job.status = 'running'
    job.error = undefined
    await store.putJob(job)
    void this.run(job, input ?? null, store, sup, null)
  }

  private async run(job: JobMeta, input: RenderInput | null, store: RenderStore, sup: Support, gesture: AudioContext | null) {
    const ctrl = new Control()
    this.ctrl = ctrl
    this.auto = false
    this.set({ job, stats: { fps: 0, etaSec: null, phaseLabel: 'เตรียมงาน' }, paused: false, persistent: store.persistent })
    void this.holdScreen()
    const hooks = { update: this.update }
    try {
      let blob: Blob
      if (job.mode === 'webcodecs') {
        try {
          blob = await runWebCodecs(job, input, store, ctrl, hooks, sup.videoCodec!)
        } catch (e) {
          if (!(e instanceof ResumeMismatch)) throw e
          // ไฟล์ชั่วคราวใช้ต่อไม่ได้ (encoder เปลี่ยน/ไฟล์หาย): ล้างช่วงภาพแล้วเริ่มภาพใหม่ เสียงที่เข้ารหัสไว้ยังใช้ได้
          console.warn('resume mismatch', e)
          job.avcC = undefined
          job.nextSeg = 0
          job.frame = 0
          if (!(await store.getChunk(`${job.id}:a`))) job.audioDone = false
          blob = await runWebCodecs(job, input, store, ctrl, hooks, sup.videoCodec!)
        }
      } else {
        blob = await runRealtime(job, input!, ctrl, hooks, sup.realtimeMime!, gesture)
        if (await needsTranscode(blob)) {
          const show = (f: number) => { job.phase = 'mux'; job.progress = 0.97 + 0.02 * f; this.update({ ...job }, { fps: 0, etaSec: null, phaseLabel: `แปลงเป็น MP4 ${Math.round(f * 100)}%` }) }
          show(0)
          try {
            blob = await transcodeToMp4(blob, fpsOf(job), () => ctrl.cancelled, show)
            job.size = blob.size
            job.mime = blob.type
            if (job.report) job.report.warnings = job.report.warnings.filter((w) => !w.startsWith('โหมดสำรองบันทึก'))
            job.note = 'แปลงเป็น MP4 (H.264 + AAC) ด้วย FFmpeg.wasm'
          } catch (e) {
            // แปลงไม่ได้: เก็บไฟล์ต้นฉบับไว้เหมือนเดิม ไม่ทำให้งานล้ม
            if (ctrl.cancelled) throw new Cancelled()
            console.warn('ffmpeg fallback failed', e)
            job.note = 'แปลงเป็น H.264 ไม่สำเร็จ ได้ไฟล์ต้นฉบับจากเบราว์เซอร์ ซึ่งบางแอปหรือ iPhone อาจเปิดไม่ได้'
          }
        }
      }
      job.fileName = job.fileName.replace(/\.[^.]+$/, '') + (blob.type.includes('mp4') ? '.mp4' : '.webm')
      if (!blob.type.includes('mp4') && !job.note) job.note = [job.note, 'เครื่องนี้บันทึกเป็น WebM (ไม่รองรับ MP4 ในโหมดสำรอง) เล่นได้ในเบราว์เซอร์/VLC แต่ iPhone/แอปแต่งคลิปบางตัวอาจเปิดไม่ได้'].filter(Boolean).join(' · ')
      const issues = await verifyExport(blob, job.totalFrames / fpsOf(job))
      if (issues.length && job.report) job.report.warnings = [...job.report.warnings, ...issues]
      job.status = 'done'
      job.phase = 'done'
      job.progress = 1
      job.frame = job.totalFrames
      this.blobs.set(job.id, blob)
      try { await store.putFile(job.id, blob) } catch (e) { job.note = [job.note, 'เก็บสำเนาไว้ในเครื่องไม่ได้ (พื้นที่เต็ม) โปรดดาวน์โหลดตอนนี้'].filter(Boolean).join(' · '); console.warn(e) }
      await store.deleteChunks(job.id).catch(() => {}) // ลบไฟล์ชั่วคราวทันทีที่เสร็จ
      await store.putJob(job)
    } catch (e) {
      if (e instanceof Cancelled) {
        await store.deleteJob(job.id).catch(() => {})
        this.set({ ...IDLE, persistent: store.persistent })
      } else {
        console.error('render failed', e)
        job.status = 'failed'
        job.error = friendly(e)
        await store.putJob(job).catch(() => {})
      }
    } finally {
      this.ctrl = null
      this.releaseScreen()
      if (this.state.job?.id === job.id) this.set({ job: { ...job }, stats: null, paused: false, persistent: store.persistent })
    }
  }

  pause() { if (this.ctrl) { this.ctrl.setPaused(true); const j = this.state.job; if (j) { j.status = 'paused'; this.set({ ...this.state, job: { ...j }, paused: true }) } } }
  resume() { if (this.ctrl) { this.ctrl.setPaused(false); const j = this.state.job; if (j) { j.status = 'running'; this.set({ ...this.state, job: { ...j }, paused: false }) } } }
  cancel() { this.ctrl?.cancel() }
  dismiss() { if (!this.ctrl) this.set({ ...IDLE, persistent: this.state.persistent }) }

  async list(): Promise<JobMeta[]> {
    const store = await getStore()
    const jobs = (await store.listJobs()).sort((a, b) => b.createdAt - a.createdAt)
    const activeId = this.state.job?.id
    return jobs.map((j) => ((j.status === 'running' || j.status === 'paused') && j.id !== activeId ? { ...j, status: 'interrupted' as const } : j))
  }
  async fileOf(job: JobMeta): Promise<Blob | undefined> {
    return this.blobs.get(job.id) ?? (await (await getStore()).getFile(job.id))
  }
  async remove(id: string) {
    if (this.state.job?.id === id && this.ctrl) return
    this.blobs.delete(id)
    await (await getStore()).deleteJob(id)
    if (this.state.job?.id === id) this.set({ ...IDLE, persistent: this.state.persistent })
  }
}

export const renderService = new RenderService()
export const useRenderState = () => useSyncExternalStore(renderService.subscribe, renderService.snapshot)
