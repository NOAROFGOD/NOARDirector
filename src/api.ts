import { buildProduction, type DirectorQuestion, type DirectorRequest, type Plan, type Production } from '../shared/director'
import type { Draft } from './types'

try { localStorage.removeItem('noar-key') } catch { /* ระบบเก่าเก็บคีย์ไว้ในเครื่อง ลบทิ้ง */ }

let device = ''
const deviceId = () => {
  try { device ||= localStorage.getItem('noar-device') ?? '' } catch { /* ไม่มีที่เก็บ */ }
  if (!device) {
    device = crypto.randomUUID()
    try { localStorage.setItem('noar-device', device) } catch { /* ใช้เฉพาะรอบนี้ */ }
  }
  return device
}

export class ApiError extends Error {
  code: string
  constructor(message: string, code = 'error') {
    super(message)
    this.code = code
  }
}

// ตัวตนอยู่ในคุกกี้ HttpOnly (เบราว์เซอร์แนบให้เอง) ส่งเพิ่มแค่รหัสอุปกรณ์สำหรับนับโควตา
export const authHeaders = () => ({ 'x-device-id': deviceId() })
export const SESSION_LOST = 'noar-session-lost'

export async function call<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, {
      method,
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(150_000),
    })
  } catch {
    throw new Error('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้หรือหมดเวลา ตรวจ My Movies ก่อนกดสร้างซ้ำ')
  }
  const data = await res.json().catch(() => null)
  if (['unauthorized', 'banned', 'expired'].includes(data?.error?.code) && path !== '/api/login')
    window.dispatchEvent(new CustomEvent(SESSION_LOST, { detail: data.error.message }))
  if (!res.ok || !data) throw new ApiError(data?.error?.message ?? `เซิร์ฟเวอร์ตอบผิดพลาด (${res.status})`, data?.error?.code)
  return data as T
}

export interface ProjectRow { id: string; title: string; genre: string; shots: number; updated: string }
type Generated = { id: string; saved: boolean; production: Production; warnings: string[] }
export type GenerateProgress = { shots?: number; visuals?: number; stage?: 'creator' | 'visual' | 'compose' | 'assistant' | 'review'; model?: string; detail?: string; neurons?: number; budget?: number }

/** ขั้น AI ถามรายละเอียดบท (ถ้าเซิร์ฟเวอร์ใช้ AI ไม่ได้ จะได้คำถามสำรองกลับมาเสมอ) */
export const askQuestions = (r: DirectorRequest) =>
  call<{ questions: DirectorQuestion[]; fallback: boolean }>('/api/questions', 'POST', r)

export async function generate(r: DirectorRequest, onProgress: (p: GenerateProgress) => void): Promise<Generated> {
  const lost = 'การเชื่อมต่อหลุดหรือหมดเวลา ตรวจ My Movies ก่อนกดสร้างซ้ำ'
  let res: Response
  try {
    res = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify(r),
      signal: AbortSignal.timeout(600_000),
    })
  } catch {
    throw new Error(lost)
  }
  if (!res.ok || !res.body) {
    const e = (await res.json().catch(() => null))?.error
    if (['unauthorized', 'banned', 'expired'].includes(e?.code))
      window.dispatchEvent(new CustomEvent(SESSION_LOST, { detail: e.message }))
    throw new ApiError(e?.message ?? `เซิร์ฟเวอร์ตอบผิดพลาด (${res.status})`, e?.code)
  }
  const reader = res.body.getReader()
  const dec = new TextDecoder()
  let buf = ''
  for (;;) {
    const chunk = await reader.read().catch(() => { throw new Error(lost) })
    if (chunk.done) throw new Error(lost)
    buf += dec.decode(chunk.value, { stream: true })
    const lines = buf.split('\n')
    buf = lines.pop()!
    for (const line of lines) {
      if (!line.trim()) continue // บรรทัดว่างจาก proxy/keep-alive ทำให้ JSON.parse ล้มทั้งงาน
      const m = JSON.parse(line)
      if (m.error) throw new ApiError(m.error, 'ai_failed')
      if (m.done) return m.done
      onProgress(m)
    }
  }
}
export const listProjects = () => call<{ projects: ProjectRow[] }>('/api/projects')
export const loadProject = (id: string) => call<{ id: string; production: Production }>(`/api/projects/${id}`)
export const deleteProject = (id: string) => call(`/api/projects/${id}`, 'DELETE')

export function toDraft(id: string, p: Production): Draft {
  const { plan, meta } = p
  return {
    projectId: id,
    production: p,
    title: plan.title,
    genre: meta.genre,
    topic: meta.topic,
    hook: plan.hook,
    tone: plan.tone,
    duration: meta.duration,
    voice: meta.voice,
    music: meta.music,
    brand: meta.brand,
    caption: plan.caption,
    hashtags: plan.hashtags,
    shots: p.timeline.map(({ start, end, ...s }) => ({ ...s })),
  }
}

export function draftToPlan(d: Draft): Plan {
  return {
    title: d.title || 'ยังไม่มีชื่อ',
    hook: d.hook,
    tone: d.tone,
    ...(d.production?.plan.mode ? { mode: d.production.plan.mode } : {}),
    ...(d.production?.plan.ending ? { ending: d.production.plan.ending } : {}),
    caption: d.caption,
    hashtags: d.hashtags,
    characters: d.production?.characters ?? [],
    ...(d.production?.plan.art ? { art: d.production.plan.art } : {}),
    shots: d.shots.map((s) => ({
      // คงการ์ด คำสำคัญ ทิศเดิน และบันทึกกำกับไว้ เวลาบันทึก/พรีวิว
      ...(s.key ? { key: s.key } : {}),
      ...(s.move ? { move: s.move } : {}),
      ...(s.card ? { card: s.card } : {}),
      ...(s.art ? { art: s.art } : {}),
      ...(s.intent ? { intent: s.intent } : {}),
      ...(s.action ? { action: s.action } : {}),
      ...(s.lighting ? { lighting: s.lighting } : {}),
      ...(s.atmosphere ? { atmosphere: s.atmosphere } : {}),
      sec: s.sec ?? 4,
      scene: s.scene ?? '',
      bg: s.bg,
      items: s.items,
      view: s.view,
      cam: s.cam,
      mood: s.mood ?? 'calm',
      speaker: s.speaker ?? 'narrator',
      say: s.say.trim() || '…',
    })),
  }
}

/** Production ของสิ่งที่กำลังแก้อยู่ ใช้เล่นพรีวิว (คำนวณในเครื่อง ไม่เรียก AI) */
export function previewProduction(d: Draft) {
  const meta = { topic: d.topic, genre: d.genre, voice: d.voice, music: d.music, brand: d.brand }
  return { ...buildProduction(draftToPlan(d), d.production?.meta ?? meta, 1).production, vector: d.production?.vector }
}

export function saveDraft(d: Draft) {
  const meta = { ...d.production!.meta, genre: d.genre }
  return call<{ id: string; production: Production; warnings: string[] }>(`/api/projects/${d.projectId}`, 'PUT', { meta, plan: draftToPlan(d) })
}


export interface ProjectVersion { id: string; created_at: string; reason: string; title: string }
export const listProjectVersions = (id: string) => call<{ versions: ProjectVersion[] }>(`/api/projects/${id}/versions`)
export const restoreProjectVersion = (id: string, snapshotId: string) =>
  call<{ ok: boolean; id: string; production: Production }>(`/api/projects/${id}/versions`, 'POST', { snapshotId })

export const createProjectVersionSnapshot = (id: string) =>
  call<{ ok: boolean; snapshotId: string }>(`/api/projects/${id}/versions`, 'POST', { action: 'snapshot' })
