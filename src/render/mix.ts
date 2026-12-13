// มิกซ์เสียงทั้งหมด (พากย์ + ดนตรี + SFX + บรรยากาศ) แบบออฟไลน์ด้วย OfflineAudioContext
// ใช้ฟังก์ชันสังเคราะห์และเส้นทางเสียงชุดเดียวกับตัวเล่นสด (engine.ts) ฟังตอนพรีวิวเป็นอย่างไร ไฟล์ที่ได้เป็นอย่างนั้น
import { ambienceBed, ambienceEvents, eighth, musicStep, playSfx } from '../audio/synth'
import type { Mix, Tracks } from '../audio/engine'

const DUCK = 0.4 // ต้องตรงกับ engine.ts

export interface MixResult {
  channels: Float32Array[]
  peak: number
  gain: number // ตัวคูณที่ใช้กันเสียงแตก (1 = ไม่ปรับ)
  voices: { used: number; clipped: number; overlaps: number }
}

const noop = () => {}

export function ctor(): typeof OfflineAudioContext | null {
  const w = globalThis as any
  return w.OfflineAudioContext ?? w.webkitOfflineAudioContext ?? null
}

export async function mixDown(tracks: Tracks, mix: Mix, seconds: number, sr: number, channels = 2): Promise<MixResult> {
  const OAC = ctor()
  if (!OAC) throw new Error('เบราว์เซอร์นี้มิกซ์เสียงแบบออฟไลน์ไม่ได้')
  const length = Math.round(seconds * sr)
  const ctx = new OAC(channels, length, sr)
  const g = () => ctx.createGain()
  const bus = { master: g(), voice: g(), music: g(), duck: g(), sfx: g() }
  bus.voice.connect(bus.master)
  bus.music.connect(bus.duck).connect(bus.master)
  bus.sfx.connect(bus.master)
  const lim = ctx.createDynamicsCompressor() // limiter กันเสียงแตก (PART 8)
  lim.threshold.value = -3; lim.knee.value = 3; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.2
  bus.master.connect(lim).connect(ctx.destination)
  bus.master.gain.value = mix.master
  bus.voice.gain.value = mix.voice
  bus.music.gain.value = mix.music
  bus.sfx.gain.value = mix.sfx

  const voices = { used: 0, clipped: 0, overlaps: 0 }
  const sorted = [...tracks.voice].sort((a, b) => a.start - b.start)
  let lastEnd = -1
  for (const v of sorted) {
    if (v.start >= seconds) { voices.clipped++; continue }
    const end = v.start + v.buffer.duration
    if (end > seconds + 0.001) voices.clipped++
    if (v.start < lastEnd - 0.02) voices.overlaps++
    lastEnd = Math.max(lastEnd, end)
    const src = ctx.createBufferSource()
    src.buffer = v.buffer
    src.connect(bus.voice)
    src.start(Math.max(0, v.start))
    voices.used++
    bus.duck.gain.setTargetAtTime(DUCK, Math.max(0, v.start - 0.08), 0.08)
    bus.duck.gain.setTargetAtTime(1, end, 0.3)
  }
  for (const seg of tracks.music) {
    const ms = eighth(seg.mood)
    const to = Math.min(seg.end, seconds)
    for (let e = 0; seg.start + e * ms < to; e++) musicStep(ctx, bus.music, noop, seg.mood, e, seg.start + e * ms)
  }
  if (mix.sfxOn) for (const c of tracks.sfx) if (c.t < seconds) playSfx(ctx, bus.sfx, noop, c.kind, c.t, c.gain)
  if (mix.ambienceOn)
    for (const a of tracks.ambience) {
      if (a.start >= seconds) continue
      const end = Math.min(a.end, seconds)
      ambienceBed(ctx, bus.sfx, noop, a.kind, a.start, end)
      ambienceEvents(ctx, bus.sfx, noop, a.kind, a.start, end, 0) // เหมือนตัวเล่นสด (เรียกทุกชนิดฉาก)
    }

  const out = await ctx.startRendering()
  const data = Array.from({ length: channels }, (_, c) => new Float32Array(out.getChannelData(c)))
  // เฟดท้าย 0.3 วินาที กันเสียงสะดุด และกันเสียงแตกด้วยการลดทั้งก้อนเมื่อพีคเกิน
  const fade = Math.min(length, Math.round(0.3 * sr))
  for (const ch of data) for (let i = 0; i < fade; i++) ch[length - 1 - i] *= i / fade
  let peak = 0
  for (const ch of data) for (let i = 0; i < ch.length; i++) { const a = Math.abs(ch[i]); if (a > peak) peak = a }
  let gain = 1
  if (peak > 0.98) {
    gain = 0.98 / peak
    for (const ch of data) for (let i = 0; i < ch.length; i++) ch[i] *= gain
  }
  return { channels: data, peak: peak * gain, gain, voices }
}
