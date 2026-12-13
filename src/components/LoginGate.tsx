import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { SESSION_LOST, call } from '../api'
import { Modal } from './Modal'
import { ArrowRight, Check } from 'lucide-react'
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

  if (booting) return <main role="status" className="grid min-h-screen place-items-center bg-white text-[15px] text-ink-400">กำลังโหลด…</main>

  if (welcome)
    return (
      <main role="status" className="grid min-h-screen place-content-center justify-items-center gap-3 bg-white p-6 text-center">
        <Logo size={56} text={false} />
        <div className="mt-4 text-[21px] text-ink-400">ยินดีต้อนรับ</div>
        <div className="break-words text-[44px] font-semibold leading-[1.15] tracking-[-0.01em] text-ink-100 sm:text-[72px]">{welcome}</div>
        <div className="mt-2 text-[15px] text-ink-400">กำลังเข้าสู่ระบบ…</div>
      </main>
    )

  if (!me)
    return (
      <main className="flex min-h-screen flex-col bg-white">
        <header className="mx-auto flex h-12 w-full max-w-[1024px] items-center px-5"><Logo size={22} /></header>
        <section className="flex flex-1 items-center justify-center px-5 pb-24 pt-8">
          <form className="w-full max-w-[420px] text-center" onSubmit={(e) => { e.preventDefault(); login() }}>
            <Logo size={64} text={false} />
            <h1 className="mt-6 text-[34px] font-semibold leading-[1.18] tracking-[-0.01em] sm:text-[44px]">เข้าสู่ระบบ NOAR tool</h1>
            <p className="mx-auto mt-3 max-w-xs text-[17px] leading-snug text-ink-400">ใส่ License Key เพื่อเริ่มทำหนังสั้นแนวตั้งของคุณ</p>

            <div className="relative mt-9">
              <input
                className="field h-14 !rounded-[14px] !pr-14 text-left !text-[17px]"
                type="password"
                aria-label="License Key"
                placeholder="License Key"
                autoComplete="current-password"
                maxLength={200}
                value={key}
                onChange={(e) => { setKey(e.target.value); setMsg('') }}
              />
              <button type="submit" disabled={busy || !key.trim()} aria-label="เข้าสู่ระบบ"
                className="absolute right-2.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-gold-500 text-white transition hover:bg-gold-600 disabled:bg-ink-600">
                {busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <ArrowRight size={18} />}
              </button>
            </div>
            <p role="alert" className="mt-3 min-h-[22px] text-[14px] text-[#d70015]">{msg}</p>
            <p className="mt-6 text-[14px] text-ink-400">ยังไม่มีคีย์? ติดต่อผู้ดูแลระบบ</p>

            <ul className="mt-14 space-y-3 border-t border-ink-700 pt-8 text-left text-[15px] text-ink-300">
              {['AI เขียนบทและกำกับภาพ หรือใช้บทของคุณเอง', 'เสียงพากย์ไทย ดนตรี และเอฟเฟกต์', 'ส่งออกวิดีโอ MP4 9:16 จากเบราว์เซอร์'].map((t) => (
                <li key={t} className="flex gap-3"><Check size={18} className="mt-0.5 shrink-0 text-gold-500" strokeWidth={2.4} />{t}</li>
              ))}
            </ul>
          </form>
        </section>
      </main>
    )

  return (
    <Ctx.Provider value={{ me, refresh, logout }}>
      {children}
      {fresh && (
        <Modal title={`${NOTICE_ICON[fresh.level]} ${fresh.title}`} onClose={() => dismiss(fresh.id)}>
          <p className="whitespace-pre-line break-words text-[15px] leading-relaxed text-ink-300">{fresh.text}</p>
          <button className="w-full rounded-full bg-gold-500 py-3 text-[17px] text-white transition hover:bg-gold-600" onClick={() => dismiss(fresh.id)}>รับทราบ</button>
        </Modal>
      )}
    </Ctx.Provider>
  )
}
