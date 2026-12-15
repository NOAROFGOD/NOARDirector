import { Fragment, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Check, LogOut, Menu, Settings as SettingsIcon, ShieldCheck, X } from 'lucide-react'
import { cn } from './ui'
import Logo from './Logo'
import { RANK, useSession } from './LoginGate'
import { GlobalOverlays, OfflineBanner, ScrollTop, SkipLink, useDocTitle, useUnsavedGuard } from './Overlays'
import { useDraft } from '../store'

const links = [
  { to: '/', label: 'ภาพรวม', end: true },
  { to: '/create', label: 'สร้างหนัง' },
  { to: '/story', label: 'บทและช็อต' },
  { to: '/studio', label: 'สตูดิโอ' },
  { to: '/render', label: 'เรนเดอร์' },
  { to: '/movies', label: 'หนังของฉัน' },
  { to: '/account', label: 'บัญชี' },
]

/** ขั้นตอนทำงานหลักของการทำหนัง แสดงบนแถบย่อยเฉพาะหน้าที่อยู่ในขั้นตอนนี้ */
const flow = [
  { to: '/create', label: 'สร้าง' },
  { to: '/story', label: 'บทและช็อต' },
  { to: '/studio', label: 'สตูดิโอ' },
  { to: '/render', label: 'เรนเดอร์' },
]

/** แถบย่อยแบบ local nav ของ apple.com: ชื่อซ้าย ขั้นตอนขวา */
function SubNav({ step }: { step: number }) {
  const { dirty, savedAt } = useDraft()
  return (
    <div className="glass sticky top-12 z-30 border-b border-black/10">
      <div className="mx-auto flex h-[52px] max-w-page items-center justify-between px-5 sm:px-8">
        <span className="flex items-center gap-2 text-[19px] font-semibold tracking-[-0.005em] text-ink-100">
          ทำหนัง
          {dirty && <span title="มีการแก้ไขที่ยังไม่ได้บันทึกขึ้นเซิร์ฟเวอร์" className="rounded-full bg-[#ff9f0a]/20 px-2 py-0.5 text-[11px] font-normal text-[#8a4b00]">แก้ไขแล้ว · ยังไม่บันทึก</span>}
          {!dirty && savedAt && <span className="hidden text-[11px] font-normal text-ink-500 sm:inline">ร่างในเครื่อง {new Date(savedAt).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}</span>}
        </span>
        <span className="text-[12px] text-ink-400 md:hidden">ขั้นที่ {step + 1} จาก {flow.length} · {flow[step].label}</span>
        <ol aria-label="ขั้นตอนทำหนัง" className="hidden items-center gap-6 md:flex">
          {flow.map((s, i) => {
            const done = i < step
            const on = i === step
            return (
              <Fragment key={s.to}>
                <li>
                  <Link to={s.to} aria-current={on ? 'step' : undefined}
                    className={cn('inline-flex items-center gap-1.5 text-[12px] transition', on ? 'font-semibold text-ink-100' : 'text-ink-400 hover:text-ink-100')}>
                    {done && <Check size={13} strokeWidth={3} className="text-gold-500" aria-label="เสร็จแล้ว" />}
                    {s.label}
                  </Link>
                </li>
              </Fragment>
            )
          })}
        </ol>
      </div>
    </div>
  )
}

export default function Layout() {
  const [open, setOpen] = useState(false)
  const [menu, setMenu] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  const { me, logout } = useSession()
  useDocTitle()
  useUnsavedGuard()
  const step = flow.findIndex((f) => f.to === pathname)
  const admin = me.plan === 'admin'
  const inAdmin = pathname.startsWith('/admin')

  useEffect(() => {
    setOpen(false)
    setMenu(false)
    window.scrollTo(0, 0)
  }, [pathname])

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [open])

  useEffect(() => {
    if (!menu) return
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setMenu(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false) }
    document.addEventListener('mousedown', away)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc) }
  }, [menu])

  const initial = me.name.slice(0, 1).toUpperCase()

  return (
    <div className="flex min-h-screen flex-col">
      <SkipLink />
      <GlobalOverlays />
      <ScrollTop />
      {/* แถบนำทางหลัก: ดำโปร่งแสงเหมือน apple.com */}
      <div aria-hidden className="scroll-progress" />
      <nav aria-label="เมนูหลัก" className="glass-dark sticky top-0 z-40 h-12">
        <div className="mx-auto flex h-full max-w-[1024px] items-center justify-between gap-2 px-5">
          <Link to="/" aria-label="NOAR tool หน้าแรก" className="flex h-full shrink-0 items-center pr-3"><Logo size={22} tone="dark" /></Link>

          <ul className="hidden h-full flex-1 items-center justify-center gap-1 md:flex lg:gap-3">
            {links.map((l) => (
              <li key={l.to} className="h-full">
                <NavLink to={l.to} end={l.end}
                  className={({ isActive }) => cn('flex h-full items-center px-2.5 text-[12px] transition lg:px-3', isActive ? 'text-white' : 'text-ink-800/75 hover:text-white')}>
                  {l.label}
                </NavLink>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-2">
            {admin && (
              <Link to="/admin" aria-current={inAdmin ? 'page' : undefined}
                className={cn('hidden items-center gap-1.5 rounded-full px-3 py-1 text-[12px] transition md:inline-flex', inAdmin ? 'bg-white text-ink-100' : 'bg-white/15 text-white hover:bg-white/25')}>
                <ShieldCheck size={13} /> Admin console
              </Link>
            )}

            <div ref={box} className="relative hidden md:block">
              <button type="button" aria-haspopup="menu" aria-expanded={menu} aria-label="บัญชีผู้ใช้" onClick={() => setMenu((v) => !v)}
                className="grid h-7 w-7 place-items-center rounded-full bg-white/15 text-[12px] font-semibold text-white transition hover:bg-white/25">{initial}</button>
              {menu && (
                <div role="menu" className="absolute right-0 top-10 w-64 overflow-hidden rounded-[18px] bg-white p-2 shadow-pop">
                  <div className="px-3 pb-2 pt-2">
                    <div className="truncate text-[15px] font-semibold text-ink-100">{me.name}</div>
                    <div className="text-[12px] text-ink-400">แพ็กเกจ {RANK[me.plan]}</div>
                  </div>
                  <div className="my-1 h-px bg-ink-700" />
                  <Link role="menuitem" to="/settings" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[14px] text-ink-100 transition hover:bg-ink-800"><SettingsIcon size={16} className="text-ink-400" />ตั้งค่า</Link>
                  <button role="menuitem" type="button" onClick={logout} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[14px] text-ink-100 transition hover:bg-ink-800"><LogOut size={16} className="text-ink-400" />ออกจากระบบ</button>
                </div>
              )}
            </div>

            <button type="button" aria-label={open ? 'ปิดเมนู' : 'เปิดเมนู'} aria-expanded={open} onClick={() => setOpen((v) => !v)}
              className="grid h-9 w-9 place-items-center rounded-full text-white md:hidden">
              {open ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </nav>

      {/* เมนูมือถือเต็มจอ ตัวหนังสือใหญ่ */}
      {open && (
        <div className="glass-dark fixed inset-x-0 bottom-0 top-12 z-30 overflow-y-auto md:hidden" style={{ background: 'rgba(22,22,23,.97)' }}>
          <div className="mx-auto flex min-h-full max-w-md flex-col px-8 pb-10 pt-6">
            <ul className="space-y-1">
              {links.map((l) => (
                <li key={l.to}>
                  <NavLink to={l.to} end={l.end}
                    className={({ isActive }) => cn('block py-2.5 text-[28px] font-semibold leading-tight tracking-[-0.005em] transition', isActive ? 'text-white' : 'text-ink-800/70 hover:text-white')}>
                    {l.label}
                  </NavLink>
                </li>
              ))}
            </ul>
            <div className="mt-8 space-y-1 border-t border-white/15 pt-6">
              {admin && (
                <Link to="/admin" className="flex items-center gap-2.5 py-2.5 text-[17px] text-white"><ShieldCheck size={19} /> Admin console</Link>
              )}
              <Link to="/settings" className="flex items-center gap-2.5 py-2.5 text-[17px] text-ink-800/80"><SettingsIcon size={19} /> ตั้งค่า</Link>
              <button type="button" onClick={logout} className="flex items-center gap-2.5 py-2.5 text-[17px] text-ink-800/80"><LogOut size={19} /> ออกจากระบบ</button>
            </div>
            <div className="mt-auto flex items-center gap-3 pt-8">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-white/15 text-[15px] font-semibold text-white">{initial}</span>
              <div className="min-w-0">
                <div className="truncate text-[15px] font-semibold text-white">{me.name}</div>
                <div className="text-[12px] text-ink-800/60">แพ็กเกจ {RANK[me.plan]}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {step >= 0 && <SubNav step={step} />}
      <OfflineBanner />

      <main id="main" tabIndex={-1} className="flex-1 outline-none"><Outlet /></main>

      <footer className="bg-ink-800 text-[12px] text-ink-400">
        <div className="mx-auto max-w-page px-5 py-6 sm:px-8">
          <p className="border-b border-ink-600 pb-4 leading-relaxed">NOAR tool สตูดิโอทำหนังสั้นแนวตั้งสไตล์การ์ตูนกระดาษตัด สร้างบท จัดภาพ พากย์เสียง และส่งออก MP4 ได้ในที่เดียว</p>
          <div className="flex flex-col gap-2 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <span>© NOAR tool สงวนลิขสิทธิ์</span>
            <ul className="flex flex-wrap gap-x-4 gap-y-1">
              {[['/create', 'สร้างหนัง'], ['/movies', 'หนังของฉัน'], ['/render', 'เรนเดอร์'], ['/account', 'บัญชี'], ['/settings', 'ตั้งค่า']].map(([to, t]) => (
                <li key={to}><Link to={to} className="transition hover:text-ink-100 hover:underline">{t}</Link></li>
              ))}
            </ul>
          </div>
        </div>
      </footer>
    </div>
  )
}
