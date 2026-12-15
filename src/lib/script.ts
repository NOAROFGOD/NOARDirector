// ฟังก์ชันล้วน (ไม่แตะ React/เบราว์เซอร์) สำหรับเครื่องมือจัดบทและช็อต — ทดสอบได้ด้วย scripts/test-features.ts
import type { Shot } from '../types'

const CAM_CYCLE: Shot['cam'][] = ['push', 'left', 'pull', 'right', 'up', 'drift', 'down']

/** รหัสช็อตใหม่ที่ไม่ซ้ำแม้สร้างหลายอันในมิลลิวินาทีเดียวกัน */
export const newId = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

/** จำนวนตัวอักษรที่ผู้พากย์ต้องอ่านจริง (ไม่นับช่องว่างและตัวแบ่ง |) */
export const shotChars = (say: string) => say.replace(/[\s|]/g, '').length

/** วินาทีของช็อต: ใช้ค่าที่ตั้งไว้ ถ้าไม่มีใช้ค่าเฉลี่ยของเรื่อง */
export const shotSeconds = (s: Pick<Shot, 'sec'>, fallback: number) => (typeof s.sec === 'number' && s.sec > 0 ? s.sec : fallback)

export function fmtTime(sec: number) {
  const s = Math.max(0, Math.round(sec))
  const m = Math.floor(s / 60)
  return m ? `${m} นาที ${s % 60} วินาที` : `${s} วินาที`
}

export interface ScriptStats { shots: number; chars: number; seconds: number; avg: number; longest: number; empty: number }

export function scriptStats(shots: Shot[], duration: number): ScriptStats {
  const fallback = shots.length ? duration / shots.length : 0
  const secs = shots.map((s) => shotSeconds(s, fallback))
  const seconds = secs.reduce((a, b) => a + b, 0)
  let longest = -1
  secs.forEach((v, i) => { if (longest < 0 || v > secs[longest]) longest = i })
  return {
    shots: shots.length,
    chars: shots.reduce((a, s) => a + shotChars(s.say), 0),
    seconds,
    avg: shots.length ? seconds / shots.length : 0,
    longest,
    empty: shots.filter((s) => !shotChars(s.say)).length,
  }
}

/** คำเตือนความยาวรวม (null = ปกติ) */
export function runtimeWarning(seconds: number): string | null {
  if (seconds > 180) return 'ยาวกว่า 3 นาที — คลิปแนวตั้งส่วนใหญ่รับได้ไม่เกินนี้'
  if (seconds > 90) return 'ยาวกว่า 90 วินาที — คนดูมักเลื่อนผ่าน ลองตัดช็อตที่ไม่จำเป็น'
  return null
}

export function toScriptText(title: string, shots: Shot[]) {
  const body = shots.map((s, i) => `${i + 1}. ${s.say.replace(/\s*\|\s*/g, ' ')}`).join('\n')
  return `${title}\n\n${body}\n`
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0')
export function srtTime(sec: number) {
  const ms = Math.round(sec * 1000)
  return `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor((ms % 3600000) / 60000))}:${pad(Math.floor((ms % 60000) / 1000))},${pad(ms % 1000, 3)}`
}

/** ไฟล์คำบรรยาย .srt จากเวลาของแต่ละช็อต */
export function toSrt(shots: Shot[], duration: number) {
  const fallback = shots.length ? duration / shots.length : 0
  let at = 0
  const out: string[] = []
  shots.forEach((s) => {
    const len = shotSeconds(s, fallback)
    const text = s.say.replace(/\s*\|\s*/g, '\n').trim()
    if (text) out.push(`${out.length + 1}\n${srtTime(at)} --> ${srtTime(at + len)}\n${text}\n`)
    at += len
  })
  return out.join('\n')
}

const escRe = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function countMatches(shots: Shot[], find: string, caseSensitive = false) {
  if (!find) return 0
  const re = new RegExp(escRe(find), caseSensitive ? 'g' : 'gi')
  return shots.reduce((n, s) => n + (s.say.match(re)?.length ?? 0), 0)
}

export function findReplace(shots: Shot[], find: string, to: string, caseSensitive = false) {
  if (!find) return { shots, count: 0 }
  const re = new RegExp(escRe(find), caseSensitive ? 'g' : 'gi')
  let count = 0
  const next = shots.map((s) => {
    const say = s.say.replace(re, () => { count++; return to })
    return say === s.say ? s : { ...s, say }
  })
  return { shots: next, count }
}

export function moveItem<T>(arr: T[], from: number, to: number) {
  if (from === to || from < 0 || to < 0 || from >= arr.length || to >= arr.length) return arr
  const copy = arr.slice()
  const [x] = copy.splice(from, 1)
  copy.splice(to, 0, x)
  return copy
}

/** ทำสำเนาช็อต (รหัสใหม่) */
export const cloneShot = (s: Shot): Shot => ({ ...s, id: newId(), items: [...s.items] })

/** ตั้งค่ามุมภาพ/กล้องให้ทุกช็อตพร้อมกัน */
export const applyToAll = (shots: Shot[], p: Partial<Pick<Shot, 'view' | 'cam'>>) => shots.map((s) => ({ ...s, ...p }))

/** สลับกล้องให้หลากหลาย: ไม่ซ้ำช็อตติดกัน ช็อตแรกคงเดิม */
export function varyCameras(shots: Shot[]): Shot[] {
  let prev: Shot['cam'] = shots[0]?.cam ?? 'still'
  return shots.map((s, i) => {
    if (i === 0) return s
    let k = (i - 1) % CAM_CYCLE.length
    if (CAM_CYCLE[k] === prev) k = (k + 1) % CAM_CYCLE.length
    prev = CAM_CYCLE[k]
    return { ...s, cam: prev }
  })
}

/** "5 นาทีที่แล้ว" แบบไทย */
export function relTime(iso: string, now = Date.now()) {
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) return ''
  const s = Math.max(0, Math.round((now - t) / 1000))
  if (s < 60) return 'เมื่อสักครู่'
  if (s < 3600) return `${Math.floor(s / 60)} นาทีที่แล้ว`
  if (s < 86400) return `${Math.floor(s / 3600)} ชั่วโมงที่แล้ว`
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} วันที่แล้ว`
  return new Date(t).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })
}

/** คำทักทายตามเวลา (ชั่วโมง 0-23) */
export const greeting = (hour: number) => (hour < 5 ? 'ดึกแล้ว' : hour < 12 ? 'อรุณสวัสดิ์' : hour < 17 ? 'สวัสดีตอนบ่าย' : hour < 20 ? 'สวัสดีตอนเย็น' : 'สวัสดีตอนค่ำ')

/** CSV ที่ Excel เปิดภาษาไทยได้ (มี BOM) และกันสูตร =,+,-,@ */
export function toCsv(rows: (string | number)[][]) {
  const cell = (v: string | number) => {
    let t = String(v)
    if (/^[=+\-@]/.test(t)) t = "'" + t
    return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
  }
  return '﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n')
}

/** เปอร์เซ็นต์โควตาที่ใช้แล้ว (null = ไม่จำกัด) */
export const quotaPct = (used: number, limit: number | null) => (limit ? Math.min(100, Math.round((used / limit) * 100)) : null)

export const IDEAS = [
  'ถ้าวันหนึ่งโลกไม่มีเสียงเลย จะเกิดอะไรขึ้น',
  'ทำไมวัดเก่าแก่ถึงมีต้นโพธิ์อยู่ข้างโบสถ์',
  'การทดลองทำให้ไข่ลอยน้ำด้วยเกลือ',
  'ตำนานปลาบึกยักษ์แห่งแม่น้ำโขง',
  'ถ้ามนุษย์ไม่ต้องนอนเลยจะเป็นอย่างไร',
  'วันที่เมืองกรุงศรีอยุธยาเปลี่ยนไปตลอดกาล',
  'ภูเขาไฟจำลองจากโซดาและเบกกิ้งโซดา',
  'ถ้าฝนตกเป็นน้ำหวานทั้งเมือง',
  'เรื่องเล่าของเรือสำเภาที่หายไปในพายุ',
  'ทำไมท้องฟ้ายามเย็นถึงเป็นสีส้ม',
]
/** สุ่มไอเดียที่ไม่ซ้ำอันเดิม */
export const pickIdea = (not = '', rnd = Math.random) => {
  const pool = IDEAS.filter((x) => x !== not)
  return pool[Math.floor(rnd() * pool.length)]
}

const VIEWS: Shot['view'][] = ['wide', 'mid', 'close', 'face']
const CAMS_ALL: Shot['cam'][] = ['still', 'push', 'pull', 'left', 'right', 'up', 'down', 'shake', 'drift']
export interface Backup { title: string; caption: string; hashtags: string[]; shots: Shot[] }

/** ไฟล์สำรองบท (ไม่รวม production ก้อนใหญ่) */
export const makeBackup = (d: { title: string; caption: string; hashtags: string[]; shots: Shot[] }) =>
  JSON.stringify({ app: 'noar', version: 1, title: d.title, caption: d.caption, hashtags: d.hashtags, shots: d.shots }, null, 2)

/** อ่านไฟล์สำรองอย่างระวัง: ตรวจรูปแบบทุกช็อต ไม่รับรหัสซ้ำ */
export function parseBackup(text: string): ({ ok: true } & Backup) | { ok: false; error: string } {
  let raw: any
  try { raw = JSON.parse(text) } catch { return { ok: false, error: 'ไฟล์ไม่ใช่ JSON ที่อ่านได้' } }
  if (raw?.app !== 'noar' || !Array.isArray(raw.shots)) return { ok: false, error: 'ไม่ใช่ไฟล์สำรองของ NOAR' }
  if (!raw.shots.length) return { ok: false, error: 'ไฟล์สำรองไม่มีช็อต' }
  if (raw.shots.length > 300) return { ok: false, error: 'จำนวนช็อตมากเกินไป (สูงสุด 300)' }
  const seen = new Set<string>()
  const shots: Shot[] = []
  for (const [i, s] of raw.shots.entries()) {
    if (typeof s?.say !== 'string' || s.say.length > 2000) return { ok: false, error: `ช็อตที่ ${i + 1} ไม่ถูกต้อง` }
    if (!Array.isArray(s.items) || !s.items.every((x: unknown) => typeof x === 'string')) return { ok: false, error: `ช็อตที่ ${i + 1} มีรายการของในฉากผิดรูปแบบ` }
    const id = typeof s.id === 'string' && s.id && !seen.has(s.id) ? s.id : newId()
    seen.add(id)
    shots.push({
      ...s, id, say: s.say, items: s.items,
      bg: typeof s.bg === 'string' && s.bg ? s.bg : 'village_day',
      view: VIEWS.includes(s.view) ? s.view : 'mid',
      cam: CAMS_ALL.includes(s.cam) ? s.cam : 'still',
    })
  }
  return {
    ok: true, shots,
    title: typeof raw.title === 'string' ? raw.title.slice(0, 200) : '',
    caption: typeof raw.caption === 'string' ? raw.caption.slice(0, 5000) : '',
    hashtags: Array.isArray(raw.hashtags) ? raw.hashtags.filter((h: unknown): h is string => typeof h === 'string').slice(0, 30) : [],
  }
}
