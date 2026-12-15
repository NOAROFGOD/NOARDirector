import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Draft, Shot } from './types'
import type { Production } from '../shared/director'
import { initialDraft } from './data/mock'
import { cloneShot, moveItem, newId } from './lib/script'

interface DraftCtx {
  draft: Draft
  /** โหลดโปรเจกต์ใหม่ (ล้างประวัติ undo และถือว่าบันทึกแล้ว) */
  setDraft: (d: Draft) => void
  updateProduction: (fn: (production: Production) => Production) => void
  patch: (p: Partial<Draft>) => void
  updateShot: (id: string, p: Partial<Shot>) => void
  addShot: () => void
  removeShot: (id: string) => void
  /** แทนที่รายการช็อตทั้งชุด (ใช้กับเครื่องมือกลุ่ม เช่น ค้นหา/แทนที่) */
  setShots: (shots: Shot[]) => void
  duplicateShot: (id: string) => string | null
  insertShotAfter: (id: string) => string | null
  moveShot: (id: string, to: number) => void
  undo: () => void
  redo: () => void
  canUndo: boolean
  canRedo: boolean
  /** มีการแก้ไขหลังโหลด/บันทึกครั้งล่าสุด */
  dirty: boolean
  /** เวลาที่ autosave ลงเครื่องล่าสุด */
  savedAt: number | null
}

const KEY = 'noar-draft'
const MAX_HISTORY = 100
const COALESCE_MS = 700

function restore(): Draft {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? '')
    if (Array.isArray(d?.shots) && d.shots.every((s: any) => typeof s?.say === 'string' && Array.isArray(s.items))) return d
  } catch { /* ยังไม่เคยบันทึก */ }
  return initialDraft
}

/** ลายเซ็นของเนื้อหาที่ผู้ใช้แก้ (ไม่รวม production ก้อนใหญ่) ใช้เทียบว่ามีการแก้ไขหรือไม่ */
const signature = (d: Draft) => JSON.stringify({ ...d, production: undefined })

const Ctx = createContext<DraftCtx | null>(null)

export function DraftProvider({ children }: { children: ReactNode }) {
  const [draft, setDraftState] = useState<Draft>(restore)
  // ref เก็บค่าล่าสุดแบบทันที เพื่อให้สั่งแก้หลายครั้งในจังหวะเดียวกันได้ถูกต้อง และไม่ต้องทำผลข้างเคียงใน updater
  const cur = useRef(draft)
  const past = useRef<Draft[]>([])
  const future = useRef<Draft[]>([])
  const lastKey = useRef<{ key: string; at: number } | null>(null)
  const baseline = useRef(signature(draft))
  const [, bump] = useState(0)
  const [savedAt, setSavedAt] = useState<number | null>(null)

  const commit = (next: Draft, key?: string) => {
    const prev = cur.current
    if (next === prev) return
    const now = Date.now()
    const same = key && lastKey.current?.key === key && now - lastKey.current.at < COALESCE_MS
    if (!same) {
      past.current.push(prev)
      if (past.current.length > MAX_HISTORY) past.current.shift()
    }
    lastKey.current = key ? { key, at: now } : null
    future.current = []
    cur.current = next
    setDraftState(next)
    bump((n) => n + 1)
  }

  const setDraft = (d: Draft) => {
    cur.current = d
    past.current = []
    future.current = []
    lastKey.current = null
    baseline.current = signature(d)
    setDraftState(d)
    bump((n) => n + 1)
  }

  const step = (from: typeof past, to: typeof past) => {
    const popped = from.current.pop()
    if (!popped) return
    to.current.push(cur.current)
    // production (ผลตรวจภาพ/เสียงจากงานเบื้องหลัง) ไม่ย้อนตาม undo จึงใช้ของล่าสุดเสมอ
    const target: Draft = { ...popped, production: cur.current.production }
    cur.current = target
    lastKey.current = null
    setDraftState(target)
    bump((n) => n + 1)
  }
  const undo = () => step(past, future)
  const redo = () => step(future, past)

  // Autosave ลงเครื่อง เปิดใหม่ทำต่อได้
  useEffect(() => {
    const save = () => {
      try { localStorage.setItem(KEY, JSON.stringify(draft)); setSavedAt(Date.now()) } catch { /* บันทึกในเครื่องไม่ได้ */ }
    }
    const t = setTimeout(save, 500)
    window.addEventListener('pagehide', save)
    return () => { clearTimeout(t); window.removeEventListener('pagehide', save) }
  }, [draft])

  const patch = (p: Partial<Draft>) => commit({ ...cur.current, ...p }, 'patch:' + Object.keys(p).join(','))
  // production อัปเดตจากงานเบื้องหลัง (ตรวจภาพ/เสียง) — ไม่นับเป็นการแก้ไขของผู้ใช้ จึงไม่เข้าประวัติ undo
  const updateProduction = (fn: (production: Production) => Production) => {
    const d = cur.current
    if (!d.production) return
    const next = { ...d, production: fn(d.production) }
    cur.current = next
    setDraftState(next)
  }
  const mapShots = (fn: (s: Shot[]) => Shot[], key?: string) => commit({ ...cur.current, shots: fn(cur.current.shots) }, key)
  const updateShot = (id: string, p: Partial<Shot>) =>
    mapShots((ss) => ss.map((s) => (s.id === id ? { ...s, ...p } : s)), 'shot:' + id + ':' + Object.keys(p).join(','))
  const addShot = () =>
    mapShots((ss) => {
      const last = ss[ss.length - 1]
      const next: Shot = {
        id: newId(),
        say: 'ข้อความใหม่ | แก้ไขได้ที่นี่',
        bg: last ? last.bg : 'village_day',
        items: [],
        view: 'mid',
        cam: 'still',
      }
      return [...ss, next]
    })
  const removeShot = (id: string) => mapShots((ss) => ss.filter((s) => s.id !== id))
  const setShots = (shots: Shot[]) => mapShots(() => shots)
  const duplicateShot = (id: string) => {
    const i = cur.current.shots.findIndex((s) => s.id === id)
    if (i < 0) return null
    const copy = cloneShot(cur.current.shots[i])
    mapShots((ss) => [...ss.slice(0, i + 1), copy, ...ss.slice(i + 1)])
    return copy.id
  }
  const insertShotAfter = (id: string) => {
    const i = cur.current.shots.findIndex((s) => s.id === id)
    if (i < 0) return null
    const base = cur.current.shots[i]
    const fresh: Shot = { id: newId(), say: 'ข้อความใหม่ | แก้ไขได้ที่นี่', bg: base.bg, items: [], view: 'mid', cam: 'still' }
    mapShots((ss) => [...ss.slice(0, i + 1), fresh, ...ss.slice(i + 1)])
    return fresh.id
  }
  const moveShot = (id: string, to: number) => {
    const i = cur.current.shots.findIndex((s) => s.id === id)
    if (i >= 0) mapShots((ss) => moveItem(ss, i, to))
  }

  const dirty = useMemo(() => signature(draft) !== baseline.current, [draft])

  return (
    <Ctx.Provider value={{
      draft, setDraft, updateProduction, patch, updateShot, addShot, removeShot, setShots, duplicateShot, insertShotAfter, moveShot,
      undo, redo, canUndo: past.current.length > 0, canRedo: future.current.length > 0, dirty, savedAt,
    }}>
      {children}
    </Ctx.Provider>
  )
}

export function useDraft() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useDraft must be used inside DraftProvider')
  return v
}
