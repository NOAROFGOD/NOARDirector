import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Clapperboard,
  Cpu,
  Film,
  FolderOpen,
  LayoutDashboard,
  Menu,
  Mountain,
  Settings as SettingsIcon,
  NotebookPen,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react'
import { cn } from './ui'
import { RANK, useSession } from './LoginGate'

interface Item {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
}

const groups: { title: string; items: Item[] }[] = [
  { title: 'ภาพรวม', items: [{ to: '/', label: 'หน้าหลัก', icon: LayoutDashboard, end: true }] },
  {
    title: 'สร้างสรรค์',
    items: [
      { to: '/create', label: 'Create Movie', icon: Clapperboard },
      { to: '/story', label: 'Story Setup', icon: NotebookPen },
      { to: '/studio', label: 'Movie Studio', icon: Film },
    ],
  },
  {
    title: 'คลังของวาด',
    items: [
      { to: '/characters', label: 'Character Library', icon: Users },
      { to: '/scenes', label: 'Scene Library', icon: Mountain },
    ],
  },
  {
    title: 'ผลงาน',
    items: [
      { to: '/render', label: 'Render Center', icon: Cpu },
      { to: '/movies', label: 'My Movies', icon: FolderOpen },
    ],
  },
  { title: 'ระบบ', items: [{ to: '/settings', label: 'Settings', icon: SettingsIcon }] },
]

function Brand() {
  return (
    <div className="flex items-center gap-3 px-2">
      <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-gold-300 to-iris-500 text-ink-950 shadow-glow">
        <Film size={20} strokeWidth={2.4} />
      </div>
      <div className="leading-tight">
        <div className="font-display text-base font-semibold text-white">Paper Story</div>
        <div className="text-[11px] tracking-widest text-gold-400">STUDIO</div>
      </div>
    </div>
  )
}

function Account() {
  const { me, logout } = useSession()
  return (
    <div className="mt-4 rounded-xl border border-ink-700 p-3">
      <div className="truncate text-sm text-white">{me.name}</div>
      <div className="text-[11px] tracking-wider text-gold-400">{RANK[me.plan]}</div>
      <button onClick={logout} className="mt-2 text-xs text-ink-300 underline">ออกจากระบบ</button>
    </div>
  )
}

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="mt-4 space-y-2">
      {groups.map((g) => (
        <div key={g.title}>
          <div className="px-3 text-[11px] text-ink-400">
            {g.title}
          </div>
          <div className="space-y-0.5">
            {g.items.map((it) => (
              <NavLink
                key={it.to}
                to={it.to}
                end={it.end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    'group flex items-center gap-3 rounded-xl px-3 py-1.5 text-sm transition',
                    isActive
                      ? 'bg-gradient-to-r from-gold-400/15 to-transparent text-gold-300 ring-1 ring-inset ring-gold-400/20'
                      : 'text-ink-300 hover:bg-ink-700/50 hover:text-white',
                  )
                }
              >
                <it.icon size={17} />
                {it.label}
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </nav>
  )
}

export default function Layout() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()

  useEffect(() => {
    setOpen(false)
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 overflow-y-auto border-r border-ink-700/70 bg-ink-900/80 p-5 backdrop-blur lg:block">
        <Brand />
        <Nav />
        <Account />
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-ink-700/70 bg-ink-900/90 px-4 py-3 backdrop-blur lg:hidden">
        <Brand />
        <button
          onClick={() => setOpen(true)}
          aria-label="เปิดเมนู"
          className="rounded-lg p-2 text-ink-200 hover:bg-ink-700"
        >
          <Menu size={22} />
        </button>
      </header>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-60 overflow-y-auto border-r border-ink-700 bg-ink-900 p-3">
            <div className="flex items-start justify-between">
              <Brand />
              <button
                onClick={() => setOpen(false)}
                aria-label="ปิดเมนู"
                className="rounded-lg p-2 text-ink-300 hover:bg-ink-700"
              >
                <X size={20} />
              </button>
            </div>
            <Nav onNavigate={() => setOpen(false)} />
            <Account />
          </div>
        </div>
      )}

      <main className="lg:pl-64">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-10">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
