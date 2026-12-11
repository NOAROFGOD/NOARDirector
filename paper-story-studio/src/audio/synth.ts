// สังเคราะห์ดนตรีประกอบ เสียงประกอบ และเสียงบรรยากาศด้วย Web Audio (ไม่ใช้ไฟล์เสียง ไม่มีลิขสิทธิ์ ไม่มีต้นทุน)
import type { AmbKind, MusicMood, SfxKind } from '../../shared/audio'

type Wave = OscillatorType
interface MoodSpec {
  bpm: number; root: number; scale: number[]; prog: number[]
  pad: { wave: Wave; gain: number; lp: number }
  arp?: { wave: Wave; gain: number; oct: number; steps: (number | null)[] }
  bass?: { steps: number[]; wave: Wave; gain: number }
  kick?: number[]; snare?: number[]; hat?: number[]
}
const MAJ = [0, 2, 4, 5, 7, 9, 11]
const MIN = [0, 2, 3, 5, 7, 8, 10]
const N = null

export const MOODS: Record<MusicMood, MoodSpec> = {
  calm: { bpm: 66, root: 53, scale: [0, 2, 4, 7, 9], prog: [0, 3, 1, 4], pad: { wave: 'sine', gain: 0.09, lp: 1800 },
    arp: { wave: 'triangle', gain: 0.07, oct: 1, steps: [0, N, 1, N, 2, N, 1, N] } },
  mystery: { bpm: 54, root: 50, scale: [0, 1, 3, 5, 7, 8, 10], prog: [0, 0, 1, 0], pad: { wave: 'triangle', gain: 0.09, lp: 1200 },
    arp: { wave: 'sine', gain: 0.06, oct: 1, steps: [0, N, N, N, 2, N, N, N] }, bass: { steps: [0], wave: 'sine', gain: 0.12 } },
  tense: { bpm: 96, root: 45, scale: MIN, prog: [0, 0, 5, 4], pad: { wave: 'sawtooth', gain: 0.06, lp: 700 },
    bass: { steps: [0, 2, 4, 6], wave: 'triangle', gain: 0.12 }, kick: [0, 4], hat: [1, 3, 5, 7] },
  wonder: { bpm: 76, root: 55, scale: [0, 2, 4, 6, 7, 9, 11], prog: [0, 1, 4, 0], pad: { wave: 'sine', gain: 0.08, lp: 2200 },
    arp: { wave: 'triangle', gain: 0.06, oct: 1, steps: [0, 1, 2, 3, 4, 3, 2, 1] } },
  happy: { bpm: 112, root: 60, scale: MAJ, prog: [0, 4, 5, 3], pad: { wave: 'triangle', gain: 0.06, lp: 2500 },
    arp: { wave: 'square', gain: 0.03, oct: 0, steps: [0, 2, 1, 2, 0, 2, 1, 2] }, bass: { steps: [0, 4], wave: 'triangle', gain: 0.12 },
    kick: [0, 4], hat: [2, 6] },
  sad: { bpm: 58, root: 50, scale: MIN, prog: [0, 5, 3, 4], pad: { wave: 'triangle', gain: 0.09, lp: 1400 },
    arp: { wave: 'sine', gain: 0.06, oct: 1, steps: [0, N, N, 1, N, N, 2, N] } },
  epic: { bpm: 84, root: 43, scale: MIN, prog: [0, 5, 2, 6], pad: { wave: 'sawtooth', gain: 0.07, lp: 1500 },
    arp: { wave: 'sawtooth', gain: 0.025, oct: 1, steps: [0, 1, 2, 1, 0, 1, 2, 1] }, bass: { steps: [0, 4], wave: 'sine', gain: 0.16 },
    kick: [0, 4], snare: [2, 6] },
}

export const eighth = (m: MusicMood) => 30 / MOODS[m].bpm
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
const note = (s: MoodSpec, i: number) => s.root + 12 * Math.floor(i / s.scale.length) + s.scale[((i % s.scale.length) + s.scale.length) % s.scale.length]

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>()
export function noise(ctx: BaseAudioContext): AudioBuffer {
  let b = noiseCache.get(ctx)
  if (!b) {
    b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const d = b.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    noiseCache.set(ctx, b)
  }
  return b
}

export type Track = (n: AudioScheduledSourceNode) => void

interface ToneOpt { wave: Wave; gain: number; attack?: number; release?: number; lp?: number; detune?: number; glideTo?: number }
function tone(ctx: BaseAudioContext, dest: AudioNode, track: Track, t: number, freq: number, dur: number, o: ToneOpt) {
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.type = o.wave
  osc.frequency.setValueAtTime(freq, t)
  if (o.glideTo) osc.frequency.exponentialRampToValueAtTime(o.glideTo, t + dur)
  if (o.detune) osc.detune.value = o.detune
  const a = o.attack ?? 0.01
  const r = o.release ?? 0.2
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(o.gain, t + a)
  g.gain.setValueAtTime(o.gain, Math.max(t + a, t + dur))
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + r)
  let out: AudioNode = osc
  if (o.lp) {
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = o.lp
    osc.connect(f)
    out = f
  }
  out.connect(g).connect(dest)
  osc.start(t)
  osc.stop(t + dur + r + 0.05)
  track(osc)
}

function burst(ctx: BaseAudioContext, dest: AudioNode, track: Track, t: number, dur: number, gain: number, type: BiquadFilterType, f0: number, f1 = f0, q = 1) {
  const src = ctx.createBufferSource()
  src.buffer = noise(ctx)
  const f = ctx.createBiquadFilter()
  f.type = type
  f.Q.value = q
  f.frequency.setValueAtTime(f0, t)
  if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(gain, t + Math.min(0.03, dur / 3))
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(f).connect(g).connect(dest)
  src.start(t, Math.random() * 1.5)
  src.stop(t + dur + 0.05)
  track(src)
}

const kick = (c: BaseAudioContext, d: AudioNode, k: Track, t: number, g: number) =>
  tone(c, d, k, t, 120, 0.12, { wave: 'sine', gain: g, release: 0.1, glideTo: 40 })

/** ตีโน้ตทีละ 1/8 ตามตารางของอารมณ์นั้น; late = วินาทีที่เลยจังหวะมาแล้ว (ใช้กับ pad ตอนกระโดดเวลา) */
export function musicStep(ctx: BaseAudioContext, dest: AudioNode, k: Track, mood: MusicMood, e: number, t: number, late = 0) {
  const s = MOODS[mood]
  const ms = eighth(mood)
  const step = e % 8
  const deg = s.prog[Math.floor(e / 8) % s.prog.length]
  const chord = [deg, deg + 2, deg + 4].map((i) => note(s, i))
  if (step === 0 || late > 0) {
    const dur = 8 * ms - late
    if (dur > 0.5)
      for (const m of chord) {
        tone(ctx, dest, k, t, hz(m), dur, { wave: s.pad.wave, gain: s.pad.gain / 2, attack: 0.5, release: 0.9, lp: s.pad.lp, detune: -5 })
        tone(ctx, dest, k, t, hz(m), dur, { wave: s.pad.wave, gain: s.pad.gain / 2, attack: 0.5, release: 0.9, lp: s.pad.lp, detune: 5 })
      }
  }
  if (late > 0) return
  const a = s.arp?.steps[step]
  if (s.arp && a != null)
    tone(ctx, dest, k, t, hz(chord[a % 3] + 12 * (Math.floor(a / 3) + s.arp.oct)), ms * 1.4, { wave: s.arp.wave, gain: s.arp.gain, release: 0.3, lp: 3200 })
  if (s.bass?.steps.includes(step)) tone(ctx, dest, k, t, hz(chord[0] - 12), ms * 1.6, { wave: s.bass.wave, gain: s.bass.gain, release: 0.15, lp: 500 })
  if (s.kick?.includes(step)) kick(ctx, dest, k, t, mood === 'epic' ? 0.35 : 0.22)
  if (s.snare?.includes(step)) burst(ctx, dest, k, t, 0.14, 0.12, 'bandpass', 1800, 1800, 0.8)
  if (s.hat?.includes(step)) burst(ctx, dest, k, t, 0.05, 0.05, 'highpass', 7000)
}

/** เอฟเฟกต์เสียง — แต่ละชนิดสั้นและเบา เพื่อไม่กลบเสียงพูด */
export function playSfx(ctx: BaseAudioContext, dest: AudioNode, k: Track, kind: SfxKind, t: number, gain: number) {
  switch (kind) {
    case 'whoosh': burst(ctx, dest, k, t, 0.65, gain * 0.5, 'bandpass', 300, 3200, 0.9); break
    case 'pop': tone(ctx, dest, k, t, 700, 0.1, { wave: 'sine', gain: gain * 0.4, release: 0.05, glideTo: 260 }); break
    case 'chime':
      tone(ctx, dest, k, t, 880, 0.9, { wave: 'sine', gain: gain * 0.25, release: 0.6 })
      tone(ctx, dest, k, t + 0.08, 1320, 0.9, { wave: 'sine', gain: gain * 0.18, release: 0.6 })
      break
    case 'hit':
      tone(ctx, dest, k, t, 130, 0.25, { wave: 'sine', gain: gain * 0.6, release: 0.2, glideTo: 38 })
      burst(ctx, dest, k, t, 0.3, gain * 0.25, 'lowpass', 1500, 200)
      break
    case 'sparkle':
      for (let i = 0; i < 5; i++) tone(ctx, dest, k, t + i * 0.07, 1500 + i * 450 + Math.random() * 200, 0.18, { wave: 'sine', gain: gain * 0.12, release: 0.25 })
      break
    case 'bell':
      for (const [m, g] of [[1, 1], [2.76, 0.5], [5.4, 0.25]] as const)
        tone(ctx, dest, k, t, 392 * m, 1.6, { wave: 'sine', gain: gain * 0.22 * g, attack: 0.005, release: 1.2 })
      break
  }
}

/** เสียงบรรยากาศแบบต่อเนื่อง (ลมกระแสน้ำ ฯลฯ) ไล่ระดับเข้า-ออกในช่วง [t0, t1] */
export function ambienceBed(ctx: BaseAudioContext, dest: AudioNode, k: Track, kind: AmbKind, t0: number, t1: number) {
  if (kind === 'birds' || kind === 'crickets') return false
  const g = ctx.createGain()
  const level = { water: 0.5, wind: 0.35, space: 0.5, lab: 0.12 }[kind]
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.linearRampToValueAtTime(level, t0 + 0.8)
  g.gain.setValueAtTime(level, Math.max(t0 + 0.8, t1 - 0.8))
  g.gain.linearRampToValueAtTime(0.0001, t1)
  g.connect(dest)
  const stopAt = t1 + 0.1
  const lfo = (target: AudioParam, rate: number, depth: number) => {
    const o = ctx.createOscillator()
    const d = ctx.createGain()
    o.frequency.value = rate
    d.gain.value = depth
    o.connect(d).connect(target)
    o.start(t0)
    o.stop(stopAt)
    k(o)
  }
  if (kind === 'water' || kind === 'wind') {
    const src = ctx.createBufferSource()
    src.buffer = noise(ctx)
    src.loop = true
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = kind === 'water' ? 700 : 380
    f.Q.value = kind === 'water' ? 0.4 : 0.9
    src.connect(f).connect(g)
    lfo(f.frequency, kind === 'water' ? 0.35 : 0.12, kind === 'water' ? 250 : 160)
    src.start(t0)
    src.stop(stopAt)
    k(src)
  } else {
    const freqs = kind === 'space' ? [55, 55.6, 82.4] : [120, 240]
    for (const f of freqs) {
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = f
      const og = ctx.createGain()
      og.gain.value = kind === 'space' ? 0.5 : 0.35
      o.connect(og).connect(g)
      o.start(t0)
      o.stop(stopAt)
      k(o)
    }
  }
  return true
}

/** เสียงบรรยากาศแบบเป็นจังหวะ (นก จิ้งหรีด) — เรียกทุกรอบ tick, คืนเวลาที่ควรมาเรียกถัดไป */
export function ambienceEvents(ctx: BaseAudioContext, dest: AudioNode, k: Track, kind: AmbKind, from: number, to: number, next: number): number {
  let t = Math.max(next, from)
  while (t < to) {
    if (kind === 'birds') {
      const base = 2200 + Math.random() * 1500
      const n = 2 + Math.floor(Math.random() * 3)
      for (let i = 0; i < n; i++) tone(ctx, dest, k, t + i * 0.11, base, 0.08, { wave: 'sine', gain: 0.05, attack: 0.01, release: 0.04, glideTo: base * 1.35 })
      t += 1.2 + Math.random() * 2.8
    } else {
      for (let i = 0; i < 3; i++) tone(ctx, dest, k, t + i * 0.07, 4300, 0.035, { wave: 'sine', gain: 0.03, attack: 0.005, release: 0.02 })
      t += 0.45 + Math.random() * 0.25
    }
  }
  return t
}
