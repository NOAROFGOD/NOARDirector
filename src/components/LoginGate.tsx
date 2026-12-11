import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { SESSION_LOST, call } from '../api'
import { Modal } from './Modal'

export type Usage = { used: number; limit: number | null }
export type Notice = { id: string; t: string; title: string; text: string; level: 'info' | 'warn' | 'promo' }
export type Me = {
  name: string
  plan: 'admin' | 'free' | 'plus'
  hint: string | null
  created: string | null
  activated: string | null
  expires: string | null
  today: string
  usage: { clip: Usage; ai: Usage; tts: Usage }
  notices: Notice[]
}

export const RANK = { admin: 'ADMIN', plus: 'PLUS+', free: 'FREE' } as const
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
      <main role="status" className="grid min-h-screen place-content-center bg-ink-800 p-6 text-center">
        <div className="font-display text-3xl tracking-[0.4em] text-ink-400">WELCOME</div>
        <div className="my-3 break-words font-display text-6xl font-extrabold text-white sm:text-8xl">{welcome}</div>
        <div className="text-sm text-ink-400">กำลังเข้าสู่ระบบ…</div>
      </main>
    )

  if (!me)
    return (
      <main
        className="flex min-h-screen flex-col items-center bg-ink-800 px-4 py-8"
        style={{ backgroundImage: 'radial-gradient(60% 35% at 15% 25%,rgba(242,97,159,.4),transparent 70%),radial-gradient(70% 35% at 70% 85%,rgba(255,154,198,.18),transparent 70%)' }}
      >
        <h1 className="font-display text-5xl font-extrabold italic tracking-wide text-white">
          NOAR<span className="text-gold-400">Studio</span>
        </h1>
        <div className="flex w-full flex-1 items-center justify-center py-8">
          <form
            className="w-full max-w-md space-y-4 rounded-3xl border border-white/10 bg-ink-950/80 p-7 shadow-glow backdrop-blur"
            onSubmit={(e) => { e.preventDefault(); login() }}
          >
            <div>
              <h2 className="text-2xl font-bold text-white">เข้าสู่ระบบ</h2>
              <p className="text-sm text-ink-400">ใส่ License Key</p>
            </div>
            <input
              className="h-14 w-full rounded-xl border border-white/10 bg-white/10 px-4 text-lg tracking-wider text-white outline-none focus:border-gold-400 focus:ring-4 focus:ring-gold-400/20"
              type="password"
              aria-label="License Key"
              placeholder="License Key"
              autoComplete="current-password"
              maxLength={200}
              value={key}
              onChange={(e) => { setKey(e.target.value); setMsg('') }}
            />
            <p role="alert" className="min-h-[20px] text-sm text-red-300">{msg}</p>
            <button disabled={busy} className="h-13 min-h-[52px] w-full rounded-xl bg-gradient-to-r from-gold-400 to-gold-300 text-lg font-bold text-white disabled:opacity-60">
              {busy ? 'กำลังตรวจสอบ…' : 'เข้าสู่ระบบ'}
            </button>
            <p className="text-center text-xs text-ink-400">ยังไม่มีคีย์? ติดต่อผู้ดูแลระบบ</p>
          </form>
        </div>
        <footer className="text-xs text-ink-500">© NOARStudio</footer>
      </main>
    )

  return (
    <Ctx.Provider value={{ me, refresh, logout }}>
      {children}
      {fresh && (
        <Modal title={`${NOTICE_ICON[fresh.level]} ${fresh.title}`} onClose={() => dismiss(fresh.id)}>
          <p className="whitespace-pre-line break-words text-sm text-ink-200">{fresh.text}</p>
          <button className="min-h-[44px] w-full rounded-xl bg-gold-400 font-semibold text-white" onClick={() => dismiss(fresh.id)}>รับทราบ</button>
        </Modal>
      )}
    </Ctx.Provider>
  )
}
