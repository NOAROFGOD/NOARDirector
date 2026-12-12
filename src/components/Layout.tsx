import { Fragment, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Check, Clapperboard, Cpu, Film, FolderOpen, LayoutDashboard, LogOut, Menu, Mountain, NotebookPen, Plus,
  Settings as SettingsIcon, Users, X, Zap, type LucideIcon,
} from 'lucide-react'
import { cn } from './ui'
import Logo from './Logo'
import { RANK, useSession } from './LoginGate'

interface Item { to: string; label: string; icon: LucideIcon; end?: boolean }

const groups: { title: string; items: Item[] }[] = [
  { title: 'ภาพรวม', items: [{ to: '/', label: 'แดชบอร์ด', icon: LayoutDashboard, end: true }] },
  { title: 'สร้างสรรค์', items: [
    { to: '/create', label: 'สร้างหนัง', icon: Clapperboard },
    { to: '/story', label: 'บทและช็อต', icon: NotebookPen },
    { to: '/studio', label: 'สตูดิโอ', icon: Film },
  ] },
  { title: 'คลังภาพ', items: [
    { to: '/characters', label: 'ตัวละคร', icon: Users },
    { to: '/scenes', label: 'ฉาก', icon: Mountain },
  ] },
  { title: 'ผลงาน', items: [
    { to: '/render', label: 'เรนเดอร์', icon: Cpu },
    { to: '/movies', label: 'หนังของฉัน', icon: FolderOpen },
  ] },
  { title: 'บัญชี', items: [{ to: '/settings', label: 'ตั้งค่า', icon: SettingsIcon }] },
]
const all = groups.flatMap((g) => g.items)
const tabs = ['/', '/create', '/studio', '/movies'].map((to) => all.find((i) => i.to === to)!)

/** ขั้นตอนทำงานหลักของการทำหนัง แสดงบนแถบด้านบนเฉพาะหน้าที่อยู่ในขั้นตอนนี้ */
const flow = [
  { to: '/create', label: 'สร้าง' },
  { to: '/story', label: 'บทและช็อต' },
  { to: '/studio', label: 'สตูดิโอ' },
  { to: '/render', label: 'เรนเดอร์' },
]

/** ปุ่มบนแถบด้านซ้าย (เดสก์ท็อป) ไอคอนอยู่บน ตัวหนังสืออยู่ล่าง */
function Rail() {
  return (
    <nav aria-label="เมนูหลัก" className="flex flex-col items-stretch gap-1">
      {groups.map((g, gi) => (
        <Fragment key={g.title}>
          {gi > 0 && <div className="mx-3 my-1 h-px bg-ink-700" />}
          {g.items.map((it) => (
            <NavLink key={it.to} to={it.to} end={it.end} title={it.label}
              className={({ isActive }) => cn('mx-2 flex flex-col items-center gap-1 rounded-xl px-1 py-2 text-[10px] font-medium leading-tight transition',
                isActive ? 'bg-gold-400/10 text-gold-500' : 'text-ink-400 hover:bg-ink-800 hover:text-ink-100')}>
              <it.icon size={20} />
              <span className="max-w-full truncate">{it.label}</span>
            </NavLink>
          ))}
        </Fragment>
      ))}
    </nav>
  )
}

/** เมนูแบบรายการยาว (ลิ้นชักบนมือถือ) */
function DrawerNav({ onNavigate }: { onNavigate: () => void }) {
  return (
    <nav className="space-y-4">
      {groups.map((g) => (
        <div key={g.title}>
          <div className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-ink-500">{g.title}</div>
          <div className="space-y-0.5">
            {g.items.map((it) => (
              <NavLink key={it.to} to={it.to} end={it.end} onClick={onNavigate}
                className={({ isActive }) => cn('flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition',
                  isActive ? 'bg-gold-400/10 text-gold-500' : 'text-ink-300 hover:bg-ink-800 hover:text-ink-100')}>
                <it.icon size={18} />
                {it.label}
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </nav>
  )
}

function Stepper({ current }: { current: number }) {
  return (
    <ol aria-label="ขั้นตอนทำหนัง" className="flex items-center gap-1">
      {flow.map((s, i) => {
        const done = i < current
        const on = i === current
        return (
          <Fragment key={s.to}>
            {i > 0 && <li aria-hidden className={cn('h-px w-5 lg:w-8', i <= current ? 'bg-gold-400' : 'bg-ink-600')} />}
            <li>
              <Link to={s.to} aria-current={on ? 'step' : undefined}
                className={cn('flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm transition',
                  on ? 'bg-gold-400/10 font-semibold text-gold-500' : done ? 'text-ink-200 hover:bg-ink-800' : 'text-ink-400 hover:bg-ink-800')}>
                <span className={cn('grid h-6 w-6 place-items-center rounded-full text-[11px] font-semibold',
                  on ? 'bg-gold-500 text-white' : done ? 'bg-emerald-500 text-white' : 'bg-ink-700 text-ink-400')}>
                  {done ? <Check size={13} strokeWidth={3} /> : i + 1}
                </span>
                {s.label}
              </Link>
            </li>
          </Fragment>
        )
      })}
    </ol>
  )
}

export default function Layout() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const { me, logout } = useSession()
  const page = all.find((i) => i.to === pathname)
  const section = groups.find((g) => g.items.some((i) => i.to === pathname))?.title
  const step = flow.findIndex((f) => f.to === pathname)

  useEffect(() => {
    setOpen(false)
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="min-h-screen">
      {/* แถบไอคอนซ้าย (เดสก์ท็อป) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[84px] flex-col items-stretch border-r border-ink-700 bg-white lg:flex">
        <Link to="/" aria-label="NOAR tool" className="grid h-14 shrink-0 place-items-center border-b border-ink-700"><img src="/favicon.svg" width={30} height={30} alt="" /></Link>
        <div className="flex-1 overflow-y-auto py-3"><Rail /></div>
        <div className="flex flex-col items-center gap-2 border-t border-ink-700 py-3">
          <span title={`${me.name} · ${RANK[me.plan]}`} className="grid h-9 w-9 place-items-center rounded-full bg-gold-500 text-sm font-semibold text-white">{me.name.slice(0, 1).toUpperCase()}</span>
          <span className="text-[9px] font-semibold tracking-wider text-gold-500">{RANK[me.plan]}</span>
          <button onClick={logout} aria-label="ออกจากระบบ" title="ออกจากระบบ" className="rounded-lg p-2 text-ink-400 hover:bg-ink-800 hover:text-ink-100"><LogOut size={17} /></button>
        </div>
      </aside>

      <div className="lg:pl-[84px]">
        {/* แถบบน: ชื่อหน้า · ขั้นตอน · ปุ่มลัด */}
        <header className="sticky top-0 z-20 flex h-14 items-center gap-4 border-b border-ink-700 bg-white/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <Link to="/" className="lg:hidden"><Logo size={26} /></Link>
          <div className="hidden min-w-0 items-baseline gap-2 lg:flex">
            <span className="font-display text-sm font-bold tracking-tight text-ink-100">NOAR <span className="font-medium text-gold-500">tool</span></span>
            {section && <span className="truncate text-xs text-ink-400">/ {section}{page ? ` · ${page.label}` : ''}</span>}
          </div>
          {step >= 0 && <div className="mx-auto hidden md:block"><Stepper current={step} /></div>}
          {step >= 0 && <span className="ml-auto text-xs font-medium text-ink-300 md:hidden">ขั้นที่ {step + 1}/{flow.length} · {flow[step].label}</span>}
          <div className={cn('flex items-center gap-2', step < 0 ? 'ml-auto' : 'md:ml-0')}>
            {me.boost && <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-700"><Zap size={12} /> งบ 5,000</span>}
            {pathname !== '/create' && (
              <Link to="/create" className="hidden items-center gap-1.5 rounded-lg bg-gold-500 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-gold-600 sm:inline-flex"><Plus size={16} /> สร้างหนังใหม่</Link>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8">
          <Outlet />
        </main>
      </div>

      {/* แถบล่างบนมือถือ */}
      <nav aria-label="เมนูหลัก" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-ink-700 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        {tabs.map((it) => (
          <NavLink key={it.to} to={it.to} end={it.end}
            className={({ isActive }) => cn('flex flex-col items-center gap-1 py-2 text-[11px] font-medium', isActive ? 'text-gold-500' : 'text-ink-400')}>
            <it.icon size={20} />{it.label}
          </NavLink>
        ))}
        <button onClick={() => setOpen(true)} className="flex flex-col items-center gap-1 py-2 text-[11px] font-medium text-ink-400"><Menu size={20} />เมนู</button>
      </nav>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 right-0 flex w-72 max-w-[85vw] flex-col bg-white p-4 shadow-pop">
            <div className="mb-4 flex items-center justify-between">
              <Logo size={28} />
              <button onClick={() => setOpen(false)} aria-label="ปิดเมนู" className="rounded-lg p-2 text-ink-400 hover:bg-ink-800"><X size={20} /></button>
            </div>
            <div className="flex-1 overflow-y-auto"><DrawerNav onNavigate={() => setOpen(false)} /></div>
            <div className="flex items-center gap-3 border-t border-ink-700 pt-4">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gold-500 text-sm font-semibold text-white">{me.name.slice(0, 1).toUpperCase()}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-ink-100">{me.name}</div>
                <div className="text-[11px] font-semibold tracking-wider text-gold-500">{RANK[me.plan]}</div>
              </div>
              <button onClick={logout} aria-label="ออกจากระบบ" className="rounded-lg p-2 text-ink-400 hover:bg-ink-800 hover:text-ink-100"><LogOut size={17} /></button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
