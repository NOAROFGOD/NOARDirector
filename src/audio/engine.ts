// ตัวเล่นเสียงฝั่งเบราว์เซอร์ (Web Audio): เสียงพูด + ดนตรี + SFX + บรรยากาศ
// ออกแบบให้ "ล้มได้โดยไม่พาภาพพัง": ทุกเมธอดไม่โยน error ออกนอก และ clock() คืน null เมื่อเสียงใช้งานไม่ได้
import type { AmbKind, AmbSeg, MusicSeg, SfxCue } from '../../shared/audio'
import { ambienceBed, ambienceEvents, eighth, musicStep, playSfx } from './synth'

export interface Tracks {
  voice: { id: string; start: number; buffer: AudioBuffer }[]
  music: MusicSeg[]
  sfx: SfxCue[]
  ambience: AmbSeg[]
}
export interface Mix { master: number; voice: number; music: number; sfx: number; sfxOn: boolean; ambienceOn: boolean }

const TICK_MS = 120
const HORIZON = 0.7 // วินาทีที่จัดคิวล่วงหน้า
const DUCK = 0.4 // ดนตรีเบาลงเท่าไรขณะมีเสียงพูด

const EMPTY: Tracks = { voice: [], music: [], sfx: [], ambience: [] }

export class AudioEngine {
  private ctx: AudioContext | null = null
  private bus!: { master: GainNode; voice: GainNode; music: GainNode; duck: GainNode; sfx: GainNode }
  private tracks: Tracks = EMPTY
  private mix: Mix = { master: 0.9, voice: 1, music: 0.35, sfx: 0.7, sfxOn: true, ambienceOn: true }
  private live = new Set<AudioScheduledSourceNode>()
  private timer = 0
  private playing = false
  private t0 = 0
  private c0 = 0
  private musicCursor = 0
  private ambNext = new Map<AmbKind, number>()
  private previewSrc: AudioBufferSourceNode | null = null
  onError: (msg: string) => void = () => {}

  get supported() {
    return typeof window !== 'undefined' && !!(window.AudioContext || (window as any).webkitAudioContext)
  }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx
    if (!this.supported) return null
    try {
      const Ctor = window.AudioContext || (window as any).webkitAudioContext
      const ctx: AudioContext = new Ctor()
      const mk = () => ctx.createGain()
      const bus = { master: mk(), voice: mk(), music: mk(), duck: mk(), sfx: mk() }
      bus.voice.connect(bus.master)
      bus.music.connect(bus.duck).connect(bus.master)
      bus.sfx.connect(bus.master)
      const lim = ctx.createDynamicsCompressor() // limiter กันเสียงแตก (PART 8)
      lim.threshold.value = -3; lim.knee.value = 3; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.2
      bus.master.connect(lim).connect(ctx.destination)
      this.ctx = ctx
      this.bus = bus
      this.applyMix()
      return ctx
    } catch (e) {
      console.error('AudioContext', e)
      this.onError('เปิดระบบเสียงของเบราว์เซอร์ไม่ได้')
      return null
    }
  }

  /** ต้องเรียกใน event handler ของการคลิก (นโยบาย autoplay ของเบราว์เซอร์) */
  unlock() {
    const ctx = this.ensure()
    if (ctx && ctx.state !== 'running') ctx.resume().catch(() => this.onError('เบราว์เซอร์ไม่อนุญาตให้เล่นเสียง'))
  }

  async decode(data: ArrayBuffer): Promise<AudioBuffer> {
    const ctx = this.ensure()
    if (!ctx) throw new Error('เบราว์เซอร์นี้เล่นเสียงไม่ได้')
    return ctx.decodeAudioData(data)
  }

  setTracks(t: Tracks) {
    this.tracks = t
    if (this.playing) this.restart()
  }

  setMix(m: Mix) {
    const flagsChanged = m.sfxOn !== this.mix.sfxOn || m.ambienceOn !== this.mix.ambienceOn
    this.mix = m
    this.applyMix()
    if (flagsChanged && this.playing) this.restart()
  }

  private applyMix() {
    if (!this.ctx) return
    const now = this.ctx.currentTime
    const m = this.mix
    this.bus.master.gain.setTargetAtTime(m.master, now, 0.03)
    this.bus.voice.gain.setTargetAtTime(m.voice, now, 0.03)
    this.bus.music.gain.setTargetAtTime(m.music, now, 0.03)
    this.bus.sfx.gain.setTargetAtTime(m.sfx, now, 0.03)
  }

  /** เวลาในหนัง (วินาที) ตามนาฬิกาเสียง — null = ให้ภาพใช้นาฬิกาของตัวเอง */
  clock(): number | null {
    if (!this.playing || !this.ctx || this.ctx.state !== 'running') return null
    return Math.max(this.t0, this.t0 + this.ctx.currentTime - this.c0) // ช่วงนำ 50ms ภาพรอเสียง
  }
  get active() {
    return this.playing
  }

  play(t: number, speed = 1) {
    this.halt()
    // เสียงเล่นเฉพาะ 1x เพื่อไม่ให้เพี้ยนระดับเสียง (ที่ความเร็วอื่นภาพเล่นเงียบ)
    if (speed !== 1) return
    const ctx = this.ensure()
    if (!ctx) return
    try {
      if (ctx.state !== 'running') ctx.resume().catch(() => {})
      this.playing = true
      this.t0 = t
      this.c0 = ctx.currentTime + 0.05
      this.scheduleFixed()
      this.startMusicAt(t)
      this.ambNext.clear()
      this.tick()
      this.timer = window.setInterval(() => this.tick(), TICK_MS)
    } catch (e) {
      console.error('audio play', e)
      this.halt()
      this.onError('เล่นเสียงไม่สำเร็จ ภาพยังเล่นต่อได้ตามปกติ')
    }
  }

  pause() {
    this.halt()
  }
  seek(t: number) {
    if (this.playing) this.play(t, 1)
  }
  private restart() {
    const t = this.clock() ?? this.t0
    this.play(t, 1)
  }

  private halt() {
    window.clearInterval(this.timer)
    this.timer = 0
    this.playing = false
    for (const n of this.live) {
      try { n.stop() } catch { /* หยุดไปแล้ว */ }
    }
    this.live.clear()
    if (this.ctx) {
      const p = this.bus.duck.gain
      p.cancelScheduledValues(this.ctx.currentTime)
      p.setValueAtTime(1, this.ctx.currentTime)
    }
  }

  private track = (n: AudioScheduledSourceNode) => {
    this.live.add(n)
    n.addEventListener('ended', () => this.live.delete(n), { once: true })
  }
  private at = (movieT: number) => this.c0 + movieT - this.t0

  /** เสียงพูด/SFX/พื้นหลังต่อเนื่อง จัดคิวทั้งหมดตอนกดเล่น (จำนวนน้อย) */
  private scheduleFixed() {
    const ctx = this.ctx!
    const now = ctx.currentTime
    const duck = this.bus.duck.gain
    for (const v of this.tracks.voice) {
      const end = v.start + v.buffer.duration
      if (end <= this.t0) continue
      const src = ctx.createBufferSource()
      src.buffer = v.buffer
      src.connect(this.bus.voice)
      const offset = Math.max(0, this.t0 - v.start)
      const when = Math.max(now, this.at(v.start))
      src.start(when, offset)
      this.track(src)
      duck.setTargetAtTime(DUCK, Math.max(now, when - 0.08), 0.08)
      duck.setTargetAtTime(1, this.at(end), 0.3)
    }
    if (this.mix.sfxOn)
      for (const c of this.tracks.sfx) if (c.t >= this.t0) playSfx(ctx, this.bus.sfx, this.track, c.kind, this.at(c.t), c.gain)
    if (this.mix.ambienceOn)
      for (const a of this.tracks.ambience) {
        if (a.end <= this.t0) continue
        ambienceBed(ctx, this.bus.sfx, this.track, a.kind, Math.max(now, this.at(Math.max(a.start, this.t0))), this.at(a.end))
      }
  }

  /** เริ่มกลางห้อง: ให้คอร์ดพื้น (pad) ดังต่อทันทีเท่าที่เหลือของห้อง แล้วโน้ตอื่นเข้าตามจังหวะปกติ */
  private startMusicAt(t: number) {
    this.musicCursor = t
    const seg = this.tracks.music.find((s) => t >= s.start && t < s.end)
    if (!seg) return
    const ms = eighth(seg.mood)
    const e0 = Math.floor((t - seg.start) / ms / 8) * 8
    const elapsed = t - (seg.start + e0 * ms)
    if (elapsed > 0.3) musicStep(this.ctx!, this.bus.music, this.track, seg.mood, e0, this.ctx!.currentTime, elapsed)
  }

  /** ดนตรีและเสียงบรรยากาศแบบจังหวะ จัดคิวต่อเนื่องทุก 120 มิลลิวินาที */
  private tick() {
    const ctx = this.ctx
    if (!ctx || !this.playing) return
    try {
      const nowT = this.t0 + ctx.currentTime - this.c0
      const to = nowT + HORIZON
      for (const seg of this.tracks.music) {
        if (seg.end <= this.musicCursor || seg.start >= to) continue
        const ms = eighth(seg.mood)
        const lo = Math.max(this.musicCursor, seg.start)
        let e = Math.ceil((lo - seg.start) / ms - 1e-6)
        for (; ; e++) {
          const t = seg.start + e * ms
          if (t >= to || t >= seg.end) break
          const when = this.at(t)
          if (ctx.currentTime - when > 0.02) continue // เลยจังหวะมาแล้ว ข้าม
          musicStep(ctx, this.bus.music, this.track, seg.mood, e, when)
        }
      }
      this.musicCursor = Math.max(this.musicCursor, to)
      if (this.mix.ambienceOn)
        for (const a of this.tracks.ambience) {
          if (a.end <= nowT || a.start >= to) continue
          const from = Math.max(a.start, nowT)
          const next = ambienceEvents(ctx, this.bus.sfx, this.track, a.kind, this.at(from), this.at(Math.min(to, a.end)), this.ambNext.get(a.kind) ?? 0)
          this.ambNext.set(a.kind, next)
        }
    } catch (e) {
      console.error('audio tick', e)
      this.halt()
      this.onError('ระบบเสียงมีปัญหา หยุดเสียงชั่วคราว (ภาพยังเล่นต่อได้)')
    }
  }
  /** ฟังเสียงเดี่ยว (ตัวอย่างเสียง / ฟังทีละบรรทัด) แยกจากตัวเล่นหลัก */
  preview(buffer: AudioBuffer, onEnd?: () => void) {
    this.stopPreview()
    const ctx = this.ensure()
    if (!ctx) return onEnd?.()
    try {
      if (ctx.state !== 'running') ctx.resume().catch(() => {})
      const src = ctx.createBufferSource()
      src.buffer = buffer
      src.connect(this.bus.voice)
      src.onended = () => {
        if (this.previewSrc === src) this.previewSrc = null
        onEnd?.()
      }
      this.previewSrc = src
      src.start()
    } catch (e) {
      console.error('preview', e)
      this.onError('เล่นตัวอย่างเสียงไม่สำเร็จ')
      onEnd?.()
    }
  }
  stopPreview() {
    try { this.previewSrc?.stop() } catch { /* จบไปแล้ว */ }
    this.previewSrc = null
  }

  dispose() {
    this.halt()
    this.stopPreview()
    this.ctx?.close().catch(() => {})
    this.ctx = null
  }
}
