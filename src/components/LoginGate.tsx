import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { SESSION_LOST, call } from '../api'
import { Modal } from './Modal'
import Logo from './Logo'

export type Usage = { used: number; limit: number | null }
export type Notice = { id: string; t: string; title: string; text: string; level: 'info' | 'warn' | 'promo' }
export type Me = {
  name: string
  plan: 'admin' | 'free' | 'plus' | 'pro'
  hint: string | null
  created: string | null
  activated: string | null
  expires: string | null
  today: string
  usage: { clip: Usage; ai: Usage; tts: Usage }
  notices: Notice[]
  boost?: boolean
}

export const RANK = { admin: 'ADMIN', plus: 'PLUS+', pro: 'PRO', free: 'FREE' } as const
export const NOTICE_ICON = { info: '📢', warn: '⚠️', promo: '🎁' } as const

type Session = { me: Me; refresh: () => Promise<void>; logout: () => void }
const Ctx = createContext<Session | null>(null)
export const useSession = () => useContext(Ctx)!

const SEEN = 'noar-seen-notices'
const readSeen = (): string[] => {
  try { return JSON.parse(localStorage.getItem(SEEN) ?? '[]') } catch { return [] }
}

export default function LoginGate({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null)
  const [booting, setBooting] = useState(true)
  const [welcome, setWelcome] = useState('')
  const [key, setKey] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [seen, setSeen] = useState(readSeen)

  const refresh = useCallback(() => call<Me>('/api/me').then(setMe).catch(() => {}), [])

  useEffect(() => {
    const lost = (e: Event) => { setMe((old) => { if (old) setMsg((e as CustomEvent<string>).detail); return null }) }
    window.addEventListener(SESSION_LOST, lost)
    refresh().finally(() => setBooting(false))
    return () => window.removeEventListener(SESSION_LOST, lost)
  }, [refresh])

  // เช็กทุกนาที: แจ้งเตือนใหม่ / คีย์ถูกลบ ระงับ หรือหมดอายุ
  const signedIn = !!me
  useEffect(() => {
    if (!signedIn) return
    const t = setInterval(() => { if (!document.hidden) refresh() }, 60_000)
    return () => clearInterval(t)
  }, [signedIn, refresh])

  const login = async () => {
    if (!key.trim()) return setMsg('กรุณากรอก License Key')
    setBusy(true)
    setMsg('')
    try {
      const r = await call<{ name: string }>('/api/login', 'POST', { key: key.trim() })
      const profile = await call<Me>('/api/me')
      setKey('')
      setWelcome(r.name)
      setTimeout(() => { setMe(profile); setWelcome('') }, 1600)
    } catch (e) {
      setMsg((e as Error).message)
    }
    setBusy(false)
  }
  const logout = () => {
    call('/api/logout', 'POST').catch(() => {}).finally(() => location.assign('/'))
  }

  const fresh = me?.notices.find((n) => !seen.includes(n.id))
  const dismiss = (id: string) => {
    const next = [...seen, id].slice(-100)
    setSeen(next)
    try { localStorage.setItem(SEEN, JSON.stringify(next)) } catch { /* จำเฉพาะรอบนี้ */ }
  }

  if (booting) return <main className="grid min-h-screen place-items-center text-sm text-ink-300">กำลังโหลด…</main>

  if (welcome)
    return (
      <main role="status" className="grid min-h-screen place-content-center justify-items-center gap-4 p-6 text-center">
        <Logo size={44} />
        <div className="text-sm text-ink-400">ยินดีต้อนรับ</div>
        <div className="break-words font-display text-4xl font-extrabold text-ink-100 sm:text-6xl">{welcome}</div>
        <div className="text-sm text-ink-400">กำลังเข้าสู่ระบบ…</div>
      </main>
    )

  if (!me)
    return (
      <main className="grid min-h-screen bg-white lg:grid-cols-2">
        <section className="hidden flex-col justify-between bg-gradient-to-br from-indigo-600 to-violet-700 p-12 text-[#fff] lg:flex">
          <div className="text-lg"><b className="font-extrabold">NOAR</b> tool</div>
          <div>
            <h2 className="max-w-md font-display text-4xl font-bold leading-tight">เปลี่ยนไอเดียเป็นหนังสั้นแนวตั้ง ในที่เดียว</h2>
            <ul className="mt-8 space-y-3 text-indigo-100">
              {['AI เขียนบทและกำกับภาพ หรือใช้บทของคุณเอง', 'เสียงพากย์ไทย ดนตรี และเอฟเฟกต์', 'ส่งออกวิดีโอ MP4 9:16 จากเบราว์เซอร์'].map((t) => <li key={t}>✓ {t}</li>)}
            </ul>
          </div>
          <div className="text-xs text-indigo-200">© NOAR tool</div>
        </section>
        <section className="flex items-center justify-center px-5 py-10">
          <form className="w-full max-w-sm space-y-4" onSubmit={(e) => { e.preventDefault(); login() }}>
            <Logo size={40} />
            <div>
              <h1 className="font-display text-2xl font-bold text-ink-100">เข้าสู่ระบบ</h1>
              <p className="text-sm text-ink-400">ใส่ License Key เพื่อเริ่มใช้งาน</p>
            </div>
            <input
              className="field h-12"
              type="password"
              aria-label="License Key"
              placeholder="License Key"
              autoComplete="current-password"
              maxLength={200}
              value={key}
              onChange={(e) => { setKey(e.target.value); setMsg('') }}
            />
            <p role="alert" className="min-h-[20px] text-sm text-red-600">{msg}</p>
            <button disabled={busy} className="min-h-[48px] w-full rounded-lg bg-gold-500 font-semibold text-white shadow-sm hover:bg-gold-600 disabled:opacity-60">
              {busy ? 'กำลังตรวจสอบ…' : 'เข้าสู่ระบบ'}
            </button>
            <p className="text-center text-xs text-ink-400">ยังไม่มีคีย์? ติดต่อผู้ดูแลระบบ</p>
          </form>
        </section>
      </main>
    )

  return (
    <Ctx.Provider value={{ me, refresh, logout }}>
      {children}
      {fresh && (
        <Modal title={`${NOTICE_ICON[fresh.level]} ${fresh.title}`} onClose={() => dismiss(fresh.id)}>
          <p className="whitespace-pre-line break-words text-sm text-ink-200">{fresh.text}</p>
          <button className="min-h-[44px] w-full rounded-lg bg-gold-500 font-semibold text-white" onClick={() => dismiss(fresh.id)}>รับทราบ</button>
        </Modal>
      )}
    </Ctx.Provider>
  )
}
