// ตรรกะเสียงที่ใช้ร่วมกันทั้ง Backend และหน้าเว็บ (Phase 4)
// ทุกอย่างในไฟล์นี้เป็นฟังก์ชันบริสุทธิ์ ไม่แตะ Production JSON Schema:
// เสียงเก็บแยกใน D1/R2 และอ้างอิงด้วย hash ของ (เสียง + ข้อความ + น้ำเสียง)
import type { Production } from './director'

/** เพิ่มเลขนี้เมื่อแก้ตารางน้ำเสียง/Adapter ที่ทำให้เสียงเปลี่ยน -> cache key ใหม่ทั้งหมด */
export const AUDIO_VERSION = 1
export const LEAD = 0.25 // เสียงเริ่มหลังเริ่มช็อตกี่วินาที
export const TAIL = 0.25 // เว้นท้ายช็อตก่อนตัดฉาก
export const FIT_MAX = 1.25 // เร่งความเร็วอัตโนมัติสูงสุดเมื่อบทยาวเกินช็อต
export const MAX_LINE_CHARS = 300
export const FLOW_PAUSE_MS = 110 // หยุดพักระหว่างช็อตในโหมดบรรยายต่อเนื่อง
export const NARRATION_CHUNK = 270 // ตัวอักษรสูงสุดต่อการเรียก TTS 1 ครั้ง (ต่ำกว่า MAX_LINE_CHARS)
export const NARRATION_GAP = 0.06 // วินาทีเว้นระหว่างท่อนที่ต่อกัน
const CHARS_PER_SEC = 8 // อัตราพูดภาษาไทยโดยประมาณที่ rate = 1

// ───────────── ผู้ให้บริการและเสียง ─────────────
export const PROVIDER_IDS = ['azure', 'google', 'elevenlabs', 'gemini', 'mock'] as const
export type ProviderId = (typeof PROVIDER_IDS)[number]
export const PROVIDER_LABEL: Record<ProviderId, string> = {
  azure: 'Azure Speech',
  google: 'Google Cloud TTS',
  elevenlabs: 'ElevenLabs',
  gemini: 'Gemini',
  mock: 'ทดสอบ (เสียงบี๊บ ไม่ใช่เสียงพูดจริง)',
}

export interface VoiceInfo { id: string; provider: ProviderId; label: string; gender: 'male' | 'female' }
/** เสียงแนะนำ — ใส่รหัสเสียงอื่นเองได้ในรูป provider:voice */
export const VOICES: VoiceInfo[] = [
  { id: 'azure:th-TH-NiwatNeural', provider: 'azure', label: 'Niwat (ชาย)', gender: 'male' },
  { id: 'azure:th-TH-PremwadeeNeural', provider: 'azure', label: 'Premwadee (หญิง)', gender: 'female' },
  { id: 'azure:th-TH-AcharaNeural', provider: 'azure', label: 'Achara (หญิง)', gender: 'female' },
  { id: 'google:th-TH-Neural2-C', provider: 'google', label: 'Neural2-C (หญิง)', gender: 'female' },
  { id: 'google:th-TH-Standard-A', provider: 'google', label: 'Standard-A (หญิง)', gender: 'female' },
  { id: 'gemini:Puck', provider: 'gemini', label: 'Puck (ชาย)', gender: 'male' },
  { id: 'gemini:Kore', provider: 'gemini', label: 'Kore (หญิง)', gender: 'female' },
  { id: 'elevenlabs:pNInz6obpgDQGcFmaJgB', provider: 'elevenlabs', label: 'Adam (ชาย)', gender: 'male' },
  { id: 'elevenlabs:21m00Tcm4TlvDq8ikWAM', provider: 'elevenlabs', label: 'Rachel (หญิง)', gender: 'female' },
  { id: 'mock:low', provider: 'mock', label: 'ทดสอบ ทุ้ม', gender: 'male' },
  { id: 'mock:high', provider: 'mock', label: 'ทดสอบ แหลม', gender: 'female' },
]

const VOICE_RE = /^[A-Za-z0-9._-]{1,80}$/
export function parseVoiceId(v: unknown): { provider: ProviderId; voice: string } | null {
  if (typeof v !== 'string') return null
  const i = v.indexOf(':')
  const provider = v.slice(0, i) as ProviderId
  const voice = v.slice(i + 1)
  if (i < 1 || !PROVIDER_IDS.includes(provider) || !VOICE_RE.test(voice)) return null
  return { provider, voice }
}
export const defaultVoice = (provider: ProviderId, gender: 'male' | 'female') =>
  (VOICES.find((v) => v.provider === provider && v.gender === gender) ?? VOICES.find((v) => v.provider === provider))?.id ?? ''

// ───────────── น้ำเสียง จังหวะ อารมณ์ ─────────────
export const DELIVERIES = ['neutral', 'documentary', 'lively', 'dramatic'] as const
export const PACES = ['slow', 'normal', 'fast'] as const
export type Delivery = (typeof DELIVERIES)[number]
export type Pace = (typeof PACES)[number]
export const DELIVERY_LABEL: Record<Delivery, string> = { neutral: 'เรียบ', documentary: 'สารคดี', lively: 'สนุกสดใส', dramatic: 'ดราม่า' }
export const PACE_LABEL: Record<Pace, string> = { slow: 'ช้า', normal: 'ปกติ', fast: 'เร็ว' }

/** rate = ตัวคูณความเร็ว, pitch = semitone, energy = ความเข้มของอารมณ์ 0–1 */
export interface Prosody { rate: number; pitch: number; energy: number; pauseMs: number }

const MOOD_BASE: Record<string, [rate: number, pitch: number, energy: number]> = {
  calm: [1, 0, 0.3], smile: [1.03, 1, 0.5], happy: [1.1, 2, 0.8], serene: [0.92, -1, 0.2],
  pray: [0.88, -1, 0.15], closed: [0.95, -1, 0.2], sad: [0.88, -2, 0.35], cry: [0.85, -1, 0.6],
  worry: [0.95, 1, 0.5], shock: [1.12, 3, 0.9], angry: [1.1, 1, 0.9], shout: [1.15, 2, 1],
  tired: [0.85, -2, 0.2], sly: [0.95, -1, 0.55], wonder: [0.98, 2, 0.65],
}
// [rate, pitch, energy, pauseMs]
const DELIVERY: Record<Delivery, [number, number, number, number]> = {
  neutral: [1, 0.5, 0.6, 220], documentary: [0.97, 0.8, 0.8, 260], lively: [1.05, 1.1, 1.1, 180], dramatic: [0.97, 1.4, 1.3, 340],
}
const PACE: Record<Pace, number> = { slow: 0.88, normal: 1, fast: 1.15 }
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
const q = (n: number, step: number) => Math.round(n / step) * step

const visible = (s: string) => s.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, '').length

/** ล้างข้อความสำหรับอ่านออกเสียง: แบ่งท่อนตาม | ตัดสัญลักษณ์ที่ TTS อ่านเพี้ยน */
export function speechParts(text: string): string[] {
  return String(text)
    .split('|')
    .map((p) =>
      p
        .replace(/https?:\/\/\S+/g, ' ')
        .replace(/[#*_~`<>[\]{}\\]/g, ' ')
        .replace(/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\uFE0F]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter((p) => /[\u0E01-\u0E2EA-Za-z0-9]/.test(p)) // ต้องมีพยัญชนะไทย/ตัวอักษร/ตัวเลขอย่างน้อยหนึ่งตัว
}

export function estimateSeconds(parts: string[], rate: number, pauseMs: number) {
  const chars = parts.reduce((a, p) => a + visible(p), 0)
  return chars / (CHARS_PER_SEC * rate) + (Math.max(0, parts.length - 1) * pauseMs) / 1000 + 0.15
}

export interface LineRequest {
  text: string // อาจมี | แบ่งท่อน
  voice: string // provider:voice
  mood: string
  pace: Pace
  delivery: Delivery
  pitch: number // semitone เฉพาะตัวละคร
  narrator: boolean
  fit: number | null // ความยาวช็อต (วินาที) ที่ต้องการให้พูดจบ หรือ null = ไม่บีบเวลา
  flow?: boolean // โหมดบรรยายต่อเนื่อง: หยุดพักระหว่างท่อนสั้นลง เล่าลื่นเป็นเรื่องเดียว
}

export class AudioInputError extends Error {}

export function resolveProsody(r: Omit<LineRequest, 'voice' | 'text'>, parts: string[]): Prosody {
  const [mr, mp, me] = MOOD_BASE[r.mood] ?? MOOD_BASE.calm
  const [dr, dp, de, basePause] = DELIVERY[r.delivery]
  const pause = r.flow ? Math.min(basePause, FLOW_PAUSE_MS) : basePause
  const soft = r.narrator ? 0.65 : 1 // ผู้บรรยายแสดงอารมณ์น้อยกว่าตัวละคร
  let rate = mr * dr * PACE[r.pace]
  if (r.fit && r.fit > 0) {
    const usable = Math.max(0.8, r.fit - LEAD - TAIL)
    const need = estimateSeconds(parts, rate, pause) / usable
    if (need > 1) rate *= Math.min(FIT_MAX, need)
  }
  return {
    rate: q(clamp(rate, 0.7, 1.5), 0.05),
    pitch: q(clamp((mp - 0) * dp * soft + r.pitch, -8, 8), 0.5),
    energy: q(clamp(me * de * soft, 0, 1), 0.05),
    pauseMs: pause,
  }
}

export interface Prepared { provider: ProviderId; voice: string; parts: string[]; prosody: Prosody; chars: number }

/** ตรวจ+แปลงคำขอ (ใช้ทั้งหน้าเว็บและ Backend ฝั่ง Backend ไม่เชื่อค่าจาก client) */
export function prepareLine(raw: unknown): Prepared {
  const r = raw as Partial<LineRequest> | null
  if (!r || typeof r !== 'object') throw new AudioInputError('คำขอไม่ถูกต้อง')
  const v = parseVoiceId(r.voice)
  if (!v) throw new AudioInputError('รหัสเสียงไม่ถูกต้อง (รูปแบบ provider:voice)')
  if (typeof r.text !== 'string') throw new AudioInputError('ไม่มีข้อความ')
  const parts = speechParts(r.text)
  const chars = parts.join('').length
  if (!parts.length) throw new AudioInputError('ข้อความไม่มีส่วนที่อ่านออกเสียงได้')
  if (r.text.length > MAX_LINE_CHARS) throw new AudioInputError(`ข้อความยาวเกิน ${MAX_LINE_CHARS} ตัวอักษร`)
  const delivery = DELIVERIES.includes(r.delivery as Delivery) ? (r.delivery as Delivery) : 'documentary'
  const pace = PACES.includes(r.pace as Pace) ? (r.pace as Pace) : 'normal'
  const fit = typeof r.fit === 'number' && r.fit > 0 ? clamp(r.fit, 1, 12) : null
  const prosody = resolveProsody(
    {
      mood: typeof r.mood === 'string' ? r.mood : 'calm',
      pace, delivery, fit,
      pitch: clamp(Number(r.pitch) || 0, -6, 6),
      narrator: !!r.narrator,
      flow: r.flow === true,
    },
    parts,
  )
  return { ...v, parts, prosody, chars }
}

/** Cache key = SHA-256 ของทุกอย่างที่ทำให้เสียงต่างกัน (ใช้ Web Crypto ได้ทั้งเบราว์เซอร์และ Workers) */
export async function lineHash(p: Prepared): Promise<string> {
  const canon = JSON.stringify([
    AUDIO_VERSION, p.provider, p.voice, p.parts,
    p.prosody.rate.toFixed(2), p.prosody.pitch.toFixed(1), p.prosody.energy.toFixed(2), p.prosody.pauseMs,
  ])
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canon))
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('')
}

// ───────────── ตั้งค่าเสียงของโปรเจกต์ (เก็บแยกจาก Production) ─────────────
export const MUSIC_CHOICES = ['inherit', 'auto', 'calm', 'mystery', 'tense', 'wonder', 'happy', 'sad', 'epic', 'none'] as const
export type MusicChoice = (typeof MUSIC_CHOICES)[number]
export type MusicMood = 'calm' | 'mystery' | 'tense' | 'wonder' | 'happy' | 'sad' | 'epic'
export const MUSIC_LABEL: Record<MusicChoice, string> = {
  inherit: 'ตามที่ตั้งในโปรเจกต์', auto: 'อัตโนมัติตามฉาก', calm: 'สงบ', mystery: 'ลึกลับ', tense: 'ตึงเครียด',
  wonder: 'น่าทึ่ง', happy: 'สนุกสดใส', sad: 'เศร้า', epic: 'ยิ่งใหญ่', none: 'ไม่ใช้ดนตรี',
}

export interface CastEntry { voice: string; pitch: number } // voice '' = อัตโนมัติ
export interface AudioSettings {
  v: 1
  provider: ProviderId | 'auto'
  delivery: Delivery
  pace: Pace
  autoFit: boolean
  retime: boolean
  narration: boolean // true = ผู้บรรยายคนเดียวอ่านต่อเนื่องทั้งเรื่อง เป็นไฟล์เสียงยาวไฟล์เดียว (ค่าเริ่มต้น)
  music: MusicChoice
  sfx: boolean
  ambience: boolean
  cast: Record<string, CastEntry>
  volume: { master: number; voice: number; music: number; sfx: number }
  mute: { voice: boolean; music: boolean; sfx: boolean }
}

export const defaultSettings = (): AudioSettings => ({
  v: 1, provider: 'auto', delivery: 'documentary', pace: 'fast', autoFit: true, retime: false, narration: true,
  music: 'inherit', sfx: true, ambience: true, cast: {},
  volume: { master: 0.9, voice: 1, music: 0.35, sfx: 0.7 },
  mute: { voice: false, music: false, sfx: false },
})

const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, lo, hi) : d)
const pickOf = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d)

export function sanitizeSettings(raw: unknown): AudioSettings {
  const d = defaultSettings()
  if (!raw || typeof raw !== 'object') return d
  const r = raw as Record<string, any>
  const cast: Record<string, CastEntry> = {}
  if (r.cast && typeof r.cast === 'object')
    for (const [k, c] of Object.entries(r.cast as Record<string, any>).slice(0, 12)) {
      if (!/^[A-Za-z0-9_]{1,40}$/.test(k) || !c || typeof c !== 'object') continue
      cast[k] = { voice: c.voice === '' || parseVoiceId(c.voice) ? String(c.voice) : '', pitch: num(c.pitch, -6, 6, 0) }
    }
  const vol = r.volume ?? {}
  const mute = r.mute ?? {}
  return {
    v: 1,
    provider: r.provider === 'auto' ? 'auto' : pickOf(r.provider, PROVIDER_IDS, 'auto'),
    delivery: pickOf(r.delivery, DELIVERIES, d.delivery),
    pace: pickOf(r.pace, PACES, d.pace),
    autoFit: r.autoFit !== false,
    retime: r.retime === true,
    narration: r.narration !== false,
    music: pickOf(r.music, MUSIC_CHOICES, d.music),
    sfx: r.sfx !== false,
    ambience: r.ambience !== false,
    cast,
    volume: {
      master: num(vol.master, 0, 1, d.volume.master), voice: num(vol.voice, 0, 1, d.volume.voice),
      music: num(vol.music, 0, 1, d.volume.music), sfx: num(vol.sfx, 0, 1, d.volume.sfx),
    },
    mute: { voice: mute.voice === true, music: mute.music === true, sfx: mute.sfx === true },
  }
}

// ───────────── บทพูดจาก Production ─────────────
const FEMALE = ['woman', 'girl']
const MODEL_PITCH: Record<string, number> = {
  boy: 3, girl: 3, student: 1, grandpa: -2, monk_elder: -2, yaksha: -5, ghost: -3, deva: 1, merchant: -1, soldier: -1,
}
export const modelGender = (m: string): 'male' | 'female' => (FEMALE.includes(m) ? 'female' : 'male')

export interface CastMember { key: string; label: string; gender: 'male' | 'female'; defaultPitch: number }
/** ผู้บรรยาย + ตัวละครที่มีบทพูดจริงในไทม์ไลน์ */
export function castMembers(p: Production): CastMember[] {
  const out: CastMember[] = [{ key: 'narrator', label: 'ผู้บรรยาย', gender: p.meta?.voice === 'female' ? 'female' : 'male', defaultPitch: 0 }]
  for (const t of p.timeline) {
    if (t.speaker === 'narrator' || out.some((c) => c.key === t.speaker)) continue
    const name = p.characters?.find((c) => c.model === t.speaker)?.name
    out.push({ key: t.speaker, label: name || t.speaker, gender: modelGender(t.speaker), defaultPitch: MODEL_PITCH[t.speaker] ?? 0 })
  }
  return out
}

export interface ScriptLine {
  index: number
  shotId: string
  speaker: string
  label: string
  text: string // ข้อความเดิม (มี |)
  mood: string
  start: number
  end: number
  slot: number
  request: LineRequest | null // null = ช็อตนี้ไม่มีเสียงอ่าน
  shots?: { id: string; chars: number }[] // โหมดบรรยายต่อเนื่อง: ช็อตที่อยู่ในท่อนนี้ตามลำดับ
}

/** provider ที่ใช้จริงเมื่อเลือก auto (มาจาก config ของ Backend) */
export function buildScript(p: Production, s: AudioSettings, provider: ProviderId): ScriptLine[] {
  if (s.narration) return buildNarration(p, s, provider)
  const members = new Map(castMembers(p).map((m) => [m.key, m]))
  return p.timeline.map((t, index) => {
    const m = members.get(t.speaker) ?? members.get('narrator')!
    const entry = s.cast[m.key]
    const voice = entry?.voice || defaultVoice(provider, m.gender)
    const slot = Math.round((t.end - t.start) * 10) / 10
    const parts = speechParts(t.say)
    const request: LineRequest | null =
      parts.length && voice
        ? {
            text: String(t.say), voice, mood: t.mood || 'calm', pace: s.pace, delivery: s.delivery,
            pitch: entry ? entry.pitch : m.defaultPitch, narrator: m.key === 'narrator', fit: s.autoFit ? slot : null,
          }
        : null
    return { index, shotId: t.id, speaker: m.key, label: m.label, text: String(t.say), mood: t.mood || 'calm', start: t.start, end: t.end, slot, request }
  })
}

// ───────────── โหมดบรรยายต่อเนื่อง (ผู้บรรยายคนเดียว ไฟล์เสียงยาวไฟล์เดียว) ─────────────
/** รวมบทของทุกช็อตเป็นบทเดียว แบ่งท่อนตามขนาดที่ TTS รับได้ แต่ละท่อนจบที่รอยต่อช็อตเสมอ แล้วนำมาต่อกันเป็นแทร็กเดียว
 *  เสียง/น้ำเสียงเดียวตลอดเรื่อง (ไม่ใช้อารมณ์รายช็อต ไม่ใช้เสียงตัวละคร) เพื่อให้ฟังลื่นเป็นเรื่องเดียว */
export function buildNarration(p: Production, s: AudioSettings, provider: ProviderId): ScriptLine[] {
  const entry = s.cast.narrator
  const gender = p.meta?.voice === 'female' ? 'female' : 'male'
  const voice = entry?.voice || defaultVoice(provider, gender)
  const lines: ScriptLine[] = []
  let cur: { shots: { id: string; chars: number; text: string }[]; start: number; end: number } | null = null
  const flush = () => {
    if (!cur) return
    const text = cur.shots.filter((x) => x.chars).map((x) => x.text).join(' | ')
    const first = cur.shots[0]
    lines.push({
      index: lines.length, shotId: first.id, speaker: 'narrator', label: `ท่อนที่ ${lines.length + 1}`, text,
      mood: 'calm', start: cur.start, end: cur.end, slot: Math.round((cur.end - cur.start) * 10) / 10,
      shots: cur.shots.map(({ id, chars }) => ({ id, chars })),
      request: text && voice
        ? { text, voice, mood: 'calm', pace: s.pace, delivery: s.delivery, pitch: entry?.pitch ?? 0, narrator: true, fit: null, flow: true }
        : null,
    })
    cur = null
  }
  for (const t of p.timeline) {
    const parts = speechParts(t.say)
    const text = parts.join(' ') // ไม่ใช้ | ภายในช็อต: อ่านต่อเนื่องไม่สะดุด
    const chars = text.replace(/\s/g, '').length
    const size = cur ? cur.shots.reduce((a, x) => a + x.text.length + 3, 0) : 0
    if (cur && size + text.length > NARRATION_CHUNK) flush()
    if (!cur) cur = { shots: [], start: t.start, end: t.end }
    cur.shots.push({ id: t.id, chars: chars ? visible(text) : 0, text })
    cur.end = t.end
  }
  flush()
  return lines
}

export interface NarrationPlan {
  starts: Record<string, number> // shotId -> วินาทีที่ประโยคของช็อตนั้นเริ่มในแทร็กเสียงยาว (นับจาก 0)
  chunkStarts: number[] // เวลาเริ่มของแต่ละท่อนในแทร็กยาว
  total: number // ความยาวแทร็กยาวทั้งหมด (วินาที)
}

/** คำนวณจุดเริ่มของแต่ละช็อตในแทร็กยาว จากความยาวเสียงจริงของแต่ละท่อน (แบ่งตามสัดส่วนตัวอักษรภายในท่อน)
 *  คืน null ถ้ายังมีท่อนที่ไม่มีความยาว (ยังสร้างเสียงไม่ครบ) */
export function planNarration(script: ScriptLine[], durations: (index: number) => number | undefined): NarrationPlan | null {
  const starts: Record<string, number> = {}
  const chunkStarts: number[] = []
  let at = 0
  for (const l of script) {
    const shots = l.shots ?? [{ id: l.shotId, chars: 1 }]
    let dur = 0
    if (l.request) {
      const d = durations(l.index)
      if (d === undefined) return null
      dur = d
    }
    chunkStarts.push(at)
    // น้ำหนักเวลา = ตัวอักษร / อัตราพูด + ช่วงหยุดระหว่างช็อต; ช็อตไม่มีเสียงได้ 0.8 วินาที
    const speaking = shots.filter((x) => x.chars > 0)
    const gaps = Math.max(0, speaking.length - 1) * (FLOW_PAUSE_MS / 1000)
    const w = shots.map((x) => (x.chars > 0 ? x.chars / CHARS_PER_SEC : l.request ? 0 : 0.8))
    const silent = l.request ? 0 : w.reduce((a, b) => a + b, 0)
    const scale = l.request ? Math.max(0.01, dur - gaps) / Math.max(0.01, w.reduce((a, b) => a + b, 0)) : 1
    let t = at
    shots.forEach((x, i) => {
      starts[x.id] = t
      t += w[i] * scale + (x.chars > 0 && i < shots.length - 1 ? FLOW_PAUSE_MS / 1000 : 0)
    })
    at += (l.request ? dur : silent) + NARRATION_GAP
  }
  return { starts, chunkStarts, total: Math.max(0, at - NARRATION_GAP) }
}

/** ปรับไทม์ไลน์ให้ภาพตามเสียงบรรยายต่อเนื่อง: ช็อตเริ่มพร้อมประโยค ไม่มีช่องว่างเงียบ ช็อตแรกเริ่มที่ 0 วินาที */
export function applyNarrationTiming(p: Production, plan: NarrationPlan): Production {
  const MIN = 1
  const raw = p.timeline.map((t, i) => (i === 0 ? 0 : Math.max(0, LEAD + (plan.starts[t.id] ?? 0) - 0.05)))
  for (let i = 1; i < raw.length; i++) raw[i] = Math.max(raw[i], raw[i - 1] + MIN) // กันช็อตสั้นเกินจนกระพริบ
  const end = Math.max(raw[raw.length - 1] + MIN, LEAD + plan.total + TAIL + 0.35)
  const r2 = (n: number) => Math.round(n * 100) / 100
  const timeline = p.timeline.map((t, i) => {
    const start = r2(raw[i])
    const stop = r2(i + 1 < raw.length ? raw[i + 1] : end)
    return { ...t, start, end: stop, sec: r2(stop - start) }
  })
  const byId = new Map(timeline.map((t) => [t.id, t]))
  const scenes = p.scenes.map((sc) => ({ ...sc, start: byId.get(sc.shots[0])!.start, end: byId.get(sc.shots[sc.shots.length - 1])!.end }))
  return { ...p, meta: { ...p.meta, duration: timeline.length ? timeline[timeline.length - 1].end : p.meta.duration }, timeline, scenes }
}

// ───────────── จัดเวลาใหม่ตามความยาวเสียงจริง ─────────────
/** ขยายเฉพาะช็อตที่เสียงยาวเกินช่อง ไม่หดช็อต ไม่แก้ Schema (ได้ Production ชุดใหม่ใช้เล่นพรีวิว) */
export function applyTiming(p: Production, durations: Record<string, number>): Production {
  let acc = 0
  const timeline = p.timeline.map((t) => {
    const need = durations[t.id] ? LEAD + durations[t.id] + TAIL : 0
    const len = Math.round(Math.max(t.end - t.start, need) * 10) / 10
    const out = { ...t, start: Math.round(acc * 10) / 10, end: Math.round((acc + len) * 10) / 10, sec: len }
    acc += len
    return out
  })
  const byId = new Map(timeline.map((t) => [t.id, t]))
  const scenes = p.scenes.map((s) => {
    const first = byId.get(s.shots[0])!
    const last = byId.get(s.shots[s.shots.length - 1])!
    return { ...s, start: first.start, end: last.end }
  })
  const total = timeline.length ? timeline[timeline.length - 1].end : p.meta.duration
  return { ...p, meta: { ...p.meta, duration: total }, timeline, scenes }
}

export const overruns = (slot: number, dur: number) => LEAD + dur + TAIL > slot + 0.05

// ───────────── แผนดนตรีและเสียงประกอบตาม Scene ─────────────
const MOOD_TO_MUSIC: Record<string, MusicMood> = {
  calm: 'calm', serene: 'calm', pray: 'calm', closed: 'calm', smile: 'happy', happy: 'happy',
  sad: 'sad', cry: 'sad', tired: 'sad', worry: 'tense', shock: 'tense', angry: 'tense', shout: 'tense',
  sly: 'mystery', wonder: 'wonder',
}
export interface MusicSeg { start: number; end: number; mood: MusicMood }

export function planMusic(p: Production, choice: MusicChoice): MusicSeg[] {
  const want = choice === 'inherit' ? (p.meta?.music ?? 'auto') : choice
  if (want === 'none' || !p.timeline.length) return []
  const end = p.timeline[p.timeline.length - 1].end
  if (want !== 'auto' && (['calm', 'mystery', 'tense', 'wonder', 'happy', 'sad', 'epic'] as string[]).includes(want))
    return [{ start: 0, end, mood: want as MusicMood }]
  const byShot = new Map(p.timeline.map((t) => [t.id, t]))
  const segs: MusicSeg[] = []
  for (const sc of p.scenes) {
    const w = new Map<MusicMood, number>()
    for (const id of sc.shots) {
      const t = byShot.get(id)!
      const m = MOOD_TO_MUSIC[t.mood] ?? 'calm'
      w.set(m, (w.get(m) ?? 0) + (t.end - t.start))
    }
    let best: MusicMood = 'calm'
    let top = -1
    for (const [m, v] of w) if (v > top) { best = m; top = v }
    if (best === 'calm') best = p.meta.genre === 'legend' ? 'mystery' : p.meta.genre === 'whatif' ? 'wonder' : 'calm'
    const last = segs[segs.length - 1]
    if (last && last.mood === best) last.end = sc.end
    else segs.push({ start: sc.start, end: sc.end, mood: best })
  }
  if (segs.length) segs[0].start = 0
  return segs
}

export type SfxKind = 'whoosh' | 'pop' | 'chime' | 'hit' | 'sparkle' | 'bell'
export type AmbKind = 'birds' | 'crickets' | 'water' | 'wind' | 'space' | 'lab'
export interface SfxCue { t: number; kind: SfxKind; gain: number }
export interface AmbSeg { start: number; end: number; kind: AmbKind }

const AMBIENCE: Record<string, AmbKind> = {
  village_day: 'birds', temple_yard_day: 'birds', forest_day: 'birds', paddy_day: 'birds',
  village_night: 'crickets', temple_yard_night: 'crickets', forest_night: 'crickets', paddy_night: 'crickets',
  riverside_day: 'water', riverside_night: 'water', space_day: 'space', space_night: 'space', hospital_day: 'lab',
}
const PRIORITY: Record<SfxKind, number> = { whoosh: 5, hit: 4, bell: 3, chime: 3, sparkle: 2, pop: 1 }
const GAIN: Record<SfxKind, number> = { whoosh: 0.8, hit: 0.9, bell: 0.6, chime: 0.6, sparkle: 0.5, pop: 0.55 }
const PERSON = ['monk', 'monk_elder', 'man', 'woman', 'farmer', 'fisher', 'grandpa', 'boy', 'girl', 'merchant', 'soldier', 'teacher', 'modern_man', 'student', 'deva', 'ghost', 'yaksha']

export function planSfx(p: Production): { cues: SfxCue[]; ambience: AmbSeg[] } {
  const raw: SfxCue[] = []
  const add = (t: number, kind: SfxKind) => raw.push({ t: Math.max(0, Math.round(t * 100) / 100), kind, gain: GAIN[kind] })
  const sceneOf = new Map<string, number>()
  p.scenes.forEach((s, i) => s.shots.forEach((id) => sceneOf.set(id, i)))
  let seen = new Set<string>()
  let cur = -1
  p.timeline.forEach((t, i) => {
    const sc = sceneOf.get(t.id) ?? 0
    if (sc !== cur) {
      cur = sc
      seen = new Set()
      if (i > 0 && !t.trans) add(t.start - 0.3, 'whoosh') // ตรงกับแผ่นกระดาษกวาดจอตอนตัดฉาก
      if (p.scenes[sc]?.bg.startsWith('temple')) add(t.start + 0.4, 'bell')
    }
    if (i === 0) add(0.15, 'chime')
    // ทรานซิชัน เอฟเฟกต์ลุ้น และ HUD มีเสียงของตัวเอง
    if (t.trans && t.trans !== 'fade') add(t.start + 0.05, t.trans === 'black' ? 'hit' : t.trans === 'white' ? 'sparkle' : 'whoosh')
    if (t.fx?.some((f) => ['impact', 'shockwave', 'blackout', 'heartbeat'].includes(f))) add(t.start + 0.1, 'hit')
    if (t.hud && !t.card) add(t.start + 0.2, t.hud.type === 'warning' ? 'hit' : t.hud.type === 'quest' || t.hud.type === 'place' ? 'chime' : 'pop')
    for (const m of t.items) if (PERSON.includes(m) && !seen.has(m)) { seen.add(m); add(t.start + 0.15, 'pop') }
    if (['shock', 'shout', 'angry'].includes(t.mood)) add(t.start + 0.08, 'hit')
    if (t.mood === 'wonder') add(t.start + 0.2, 'sparkle')
  })
  // เลือกตามความสำคัญ ห้ามถี่กว่า 0.7 วินาที ไม่ให้เสียงประกอบรกจนกลบเสียงพูด
  const kept: SfxCue[] = []
  for (const c of [...raw].sort((a, b) => PRIORITY[b.kind] - PRIORITY[a.kind] || a.t - b.t))
    if (kept.every((k) => Math.abs(k.t - c.t) >= 0.7)) kept.push(c)
  kept.sort((a, b) => a.t - b.t)

  const ambience: AmbSeg[] = []
  for (const sc of p.scenes) {
    const kind = AMBIENCE[sc.bg]
    if (!kind) continue
    const last = ambience[ambience.length - 1]
    if (last && last.kind === kind && Math.abs(last.end - sc.start) < 0.05) last.end = sc.end
    else ambience.push({ start: sc.start, end: sc.end, kind })
  }
  return { cues: kept, ambience }
}
