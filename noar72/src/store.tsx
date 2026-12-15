import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Draft, Shot } from './types'
import type { Production } from '../shared/director'
import { initialDraft } from './data/mock'

interface DraftCtx {
  draft: Draft
  setDraft: (d: Draft) => void
  updateProduction: (fn: (production: Production) => Production) => void
  patch: (p: Partial<Draft>) => void
  updateShot: (id: string, p: Partial<Shot>) => void
  addShot: () => void
  removeShot: (id: string) => void
}

const KEY = 'noar-draft'
function restore(): Draft {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? '')
    if (Array.isArray(d?.shots) && d.shots.every((s: any) => typeof s?.say === 'string' && Array.isArray(s.items))) return d
  } catch { /* ยังไม่เคยบันทึก */ }
  return initialDraft
}

const Ctx = createContext<DraftCtx | null>(null)

export function DraftProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<Draft>(restore)

  // Autosave ลงเครื่อง เปิดใหม่ทำต่อได้
  useEffect(() => {
    const save = () => {
      try { localStorage.setItem(KEY, JSON.stringify(draft)) } catch { /* บันทึกในเครื่องไม่ได้ */ }
    }
    const t = setTimeout(save, 500)
    window.addEventListener('pagehide', save)
    return () => { clearTimeout(t); window.removeEventListener('pagehide', save) }
  }, [draft])

  const patch = (p: Partial<Draft>) => setDraft((d) => ({ ...d, ...p }))
  const updateProduction = (fn: (production: Production) => Production) => setDraft((d) => d.production ? { ...d, production: fn(d.production) } : d)
  const updateShot = (id: string, p: Partial<Shot>) =>
    setDraft((d) => ({ ...d, shots: d.shots.map((s) => (s.id === id ? { ...s, ...p } : s)) }))
  const addShot = () =>
    setDraft((d) => {
      const last = d.shots[d.shots.length - 1]
      const next: Shot = {
        id: 's' + Date.now(),
        say: 'ข้อความใหม่ | แก้ไขได้ที่นี่',
        bg: last ? last.bg : 'village_day',
        items: [],
        view: 'mid',
        cam: 'still',
      }
      return { ...d, shots: [...d.shots, next] }
    })
  const removeShot = (id: string) =>
    setDraft((d) => ({ ...d, shots: d.shots.filter((s) => s.id !== id) }))

  return (
    <Ctx.Provider value={{ draft, setDraft, updateProduction, patch, updateShot, addShot, removeShot }}>
      {children}
    </Ctx.Provider>
  )
}

export function useDraft() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useDraft must be used inside DraftProvider')
  return v
}
