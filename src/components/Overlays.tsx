import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowUp, CornerDownLeft, Search, WifiOff } from 'lucide-react'
import { useDraft } from '../store'
import { useSession } from './LoginGate'
import { useToast } from '../lib/toast'
import { readReduceMotion, setReduceMotion } from '../lib/prefs'

const editable = (t: EventTarget | null) => {
  const el = t as HTMLElement | null
  return !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))
}

const TITLES: Record<string, string> = {
  '/': 'ภาพรวม', '/create': 'สร้างหนัง', '/story': 'บทและช็อต', '/studio': 'สตูดิโอ', '/render': 'เรนเดอร์',
  '/movies': 'หนังของฉัน', '/settings': 'ตั้งค่า', '/account': 'บัญชี', '/pay': 'ชำระเงิน', '/admin': 'Admin console',
}

/** ชื่อแท็บเบราว์เซอร์ตามหน้า (และจุด • เมื่อมีการแก้ไขที่ยังไม่บันทึก) */
export function useDocTitle() {
  const { pathname } = useLocation()
  const { dirty } = useDraft()
  useEffect(() => {
    const t = TITLES[pathname] ?? 'NOAR'
    document.title = `${dirty ? '• ' : ''}${t} · NOAR tool`
  }, [pathname, dirty])
}

/** เตือนก่อนปิดแท็บเมื่อมีการแก้ไขที่ยังไม่ได้บันทึกขึ้นเซิร์ฟเวอร์ */
export function useUnsavedGuard() {
  const { dirty } = useDraft()
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
}

export function SkipLink() {
  return <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:rounded-full focus:bg-white focus:px-5 focus:py-2.5 focus:text-[14px] focus:shadow-pop">ข้ามไปเนื้อหา</a>
}

export function OfflineBanner() {
  const [off, setOff] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false)
  useEffect(() => {
    const on = () => setOff(false)
    const out = () => setOff(true)
    window.addEventListener('online', on)
    window.addEventListener('offline', out)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', out) }
  }, [])
  if (!off) return null
  return (
    <div role="alert" className="sticky top-12 z-30 flex items-center justify-center gap-2 bg-[#ff9f0a] px-4 py-2 text-[13px] text-black">
      <WifiOff size={15} /> ไม่มีอินเทอร์เน็ต — การบันทึกและ AI จะใช้ไม่ได้จนกว่าจะเชื่อมต่อ แต่ร่างยังถูกเก็บในเครื่อง
    </div>
  )
}

export function ScrollTop() {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const on = () => setShow(window.scrollY > 600)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  if (!show) return null
  return (
    <button type="button" aria-label="กลับขึ้นบนสุด" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      className="fixed bottom-5 right-5 z-40 grid h-11 w-11 place-items-center rounded-full bg-ink-100 text-white shadow-pop transition hover:bg-ink-200">
      <ArrowUp size={18} />
    </button>
  )
}

const SHORTCUTS: [string, string][] = [
  ['Ctrl/⌘ + K', 'เปิดค้นหาคำสั่ง'],
  ['?', 'แสดงหน้าต่างนี้'],
  ['Ctrl/⌘ + Z', 'เลิกทำการแก้บท/ช็อต'],
  ['Ctrl/⌘ + Shift + Z  หรือ  Ctrl + Y', 'ทำซ้ำ'],
  ['← / →', 'สตูดิโอ: ช็อตก่อนหน้า/ถัดไป'],
  ['Alt + D', 'สตูดิโอ: ทำสำเนาช็อต'],
  ['Alt + N', 'สตูดิโอ: แทรกช็อตถัดไป'],
  ['Alt + ← / →', 'สตูดิโอ: ย้ายช็อต'],
  ['/', 'หนังของฉัน: ไปที่ช่องค้นหา'],
  ['Esc', 'ปิดหน้าต่าง / ล้างคำค้นหา'],
]

function ShortcutHelp({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-[75] grid place-items-center bg-black/40 p-4 backdrop-blur-md" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div role="dialog" aria-modal="true" aria-label="คีย์ลัด" className="w-full max-w-md rounded-[28px] bg-white p-7 shadow-pop">
        <h2 className="mb-4 text-[24px] font-semibold tracking-[-0.005em]">คีย์ลัด</h2>
        <dl className="divide-y divide-ink-700">
          {SHORTCUTS.map(([k, d]) => (
            <div key={k} className="flex items-center justify-between gap-4 py-2.5 text-[14px]">
              <dt className="text-ink-300">{d}</dt>
              <dd><kbd className="whitespace-nowrap rounded-lg bg-ink-800 px-2 py-1 text-[12px] text-ink-100">{k}</kbd></dd>
            </div>
          ))}
        </dl>
        <button type="button" onClick={onClose} className="mt-5 w-full rounded-full bg-ink-800 py-2.5 text-[15px] hover:bg-ink-700">ปิด</button>
      </div>
    </div>
  )
}

interface Cmd { id: string; label: string; hint?: string; run: () => void }

function Palette({ cmds, onClose }: { cmds: Cmd[]; onClose: () => void }) {
  const [q, setQ] = useState('')
  const [at, setAt] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const list = useMemo(() => {
    const k = q.trim().toLowerCase()
    return k ? cmds.filter((c) => (c.label + ' ' + (c.hint ?? '')).toLowerCase().includes(k)) : cmds
  }, [q, cmds])
  useEffect(() => input.current?.focus(), [])
  useEffect(() => setAt(0), [q])
  const go = (c: Cmd | undefined) => { if (c) { onClose(); c.run() } }
  const key = (e: ReactKeyEvent) => {
    if (e.key === 'Escape') onClose()
    else if (e.key === 'ArrowDown') { e.preventDefault(); setAt((i) => Math.min(list.length - 1, i + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((i) => Math.max(0, i - 1)) }
    else if (e.key === 'Enter') { e.preventDefault(); go(list[at]) }
  }
  return (
    <div className="fixed inset-0 z-[75] flex items-start justify-center bg-black/40 p-4 pt-[12vh] backdrop-blur-md" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div role="dialog" aria-modal="true" aria-label="ค้นหาคำสั่ง" onKeyDown={key} className="w-full max-w-lg overflow-hidden rounded-[22px] bg-white shadow-pop">
        <label className="flex items-center gap-3 border-b border-ink-700 px-5 py-4">
          <Search size={18} className="text-ink-500" />
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="พิมพ์คำสั่ง เช่น สตูดิโอ, เลิกทำ" className="w-full bg-transparent text-[16px] outline-none placeholder:text-ink-500" aria-label="ค้นหาคำสั่ง" />
        </label>
        <ul role="listbox" className="max-h-[50vh] overflow-y-auto p-2">
          {list.map((c, i) => (
            <li key={c.id} role="option" aria-selected={i === at}>
              <button type="button" onMouseEnter={() => setAt(i)} onClick={() => go(c)}
                className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] ${i === at ? 'bg-ink-800' : ''}`}>
                <span>{c.label}</span>
                {i === at ? <CornerDownLeft size={14} className="text-ink-500" /> : c.hint && <span className="text-[12px] text-ink-500">{c.hint}</span>}
              </button>
            </li>
          ))}
          {!list.length && <li className="px-3 py-6 text-center text-[14px] text-ink-400">ไม่พบคำสั่ง</li>}
        </ul>
      </div>
    </div>
  )
}

/** ตัวจัดการ overlay และคีย์ลัดทั้งแอป: ค้นหาคำสั่ง, ช่วยเหลือคีย์ลัด, เลิกทำ/ทำซ้ำ */
export function GlobalOverlays() {
  const nav = useNavigate()
  const toast = useToast()
  const { undo, redo, canUndo, canRedo } = useDraft()
  const { logout, me } = useSession()
  const [palette, setPalette] = useState(false)
  const [help, setHelp] = useState(false)
  const latest = useRef({ undo, redo, canUndo, canRedo })
  latest.current = { undo, redo, canUndo, canRedo }

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((v) => !v); return }
      if (editable(e.target)) return // ในช่องพิมพ์ใช้ undo ของเบราว์เซอร์
      const L = latest.current
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) { if (L.canRedo) { L.redo(); toast('ทำซ้ำแล้ว', 'info') } } else if (L.canUndo) { L.undo(); toast('เลิกทำแล้ว', 'info') }
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        if (L.canRedo) { L.redo(); toast('ทำซ้ำแล้ว', 'info') }
      } else if (!mod && !e.altKey && e.key === '?') { e.preventDefault(); setHelp(true) }
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [toast])

  const cmds: Cmd[] = useMemo(() => {
    const go = (to: string) => () => nav(to)
    const list: Cmd[] = [
      { id: 'home', label: 'ไปหน้าภาพรวม', hint: 'หน้า', run: go('/') },
      { id: 'create', label: 'สร้างหนังใหม่', hint: 'หน้า', run: go('/create') },
      { id: 'story', label: 'ไปหน้าบทและช็อต', hint: 'หน้า', run: go('/story') },
      { id: 'studio', label: 'ไปสตูดิโอ', hint: 'หน้า', run: go('/studio') },
      { id: 'render', label: 'ไปศูนย์เรนเดอร์', hint: 'หน้า', run: go('/render') },
      { id: 'movies', label: 'ไปหนังของฉัน', hint: 'หน้า', run: go('/movies') },
      { id: 'account', label: 'ไปหน้าบัญชี', hint: 'หน้า', run: go('/account') },
      { id: 'settings', label: 'ไปตั้งค่า', hint: 'หน้า', run: go('/settings') },
      { id: 'undo', label: 'เลิกทำ', hint: 'Ctrl+Z', run: () => (latest.current.canUndo ? latest.current.undo() : toast('ไม่มีอะไรให้เลิกทำ', 'info')) },
      { id: 'redo', label: 'ทำซ้ำ', hint: 'Ctrl+Shift+Z', run: () => (latest.current.canRedo ? latest.current.redo() : toast('ไม่มีอะไรให้ทำซ้ำ', 'info')) },
      { id: 'motion', label: 'สลับโหมดลดการเคลื่อนไหว', hint: 'การเข้าถึง', run: () => { const on = !readReduceMotion(); setReduceMotion(on); toast(on ? 'เปิดโหมดลดการเคลื่อนไหว' : 'ปิดโหมดลดการเคลื่อนไหว', 'info') } },
      { id: 'help', label: 'ดูคีย์ลัดทั้งหมด', hint: '?', run: () => setHelp(true) },
      { id: 'logout', label: 'ออกจากระบบ', run: logout },
    ]
    if (me.plan === 'admin') list.splice(8, 0, { id: 'admin', label: 'ไป Admin console', hint: 'หน้า', run: go('/admin') })
    return list
  }, [nav, toast, logout, me.plan])

  return (
    <>
      {palette && <Palette cmds={cmds} onClose={() => setPalette(false)} />}
      {help && <ShortcutHelp onClose={() => setHelp(false)} />}
    </>
  )
}
