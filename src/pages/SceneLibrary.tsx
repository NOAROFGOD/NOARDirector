import { useState } from 'react'
import { Cloud, Moon, Mountain, Sun, Sunrise, Sunset } from 'lucide-react'
import { Badge, Chip, EmptyState, PageHeader, Panel, cn } from '../components/ui'
import { sceneTimes, scenes } from '../data/mock'
import type { TimeOfDay } from '../types'

const timeIcon = { dawn: Sunrise, day: Sun, evening: Sunset, night: Moon } as const
const timeLabel: Record<TimeOfDay, string> = { dawn: 'เช้าตรู่', day: 'กลางวัน', evening: 'เย็น', night: 'กลางคืน' }
const countOf = (id: string) => (id === 'all' ? scenes.length : scenes.filter((s) => s.time === id).length)

export default function SceneLibrary() {
  const [time, setTime] = useState('all')
  const [selId, setSelId] = useState(scenes[0].id)
  const list = scenes.filter((s) => time === 'all' || s.time === time)
  const sel = scenes.find((s) => s.id === selId) ?? scenes[0]
  const SelIcon = timeIcon[sel.time] ?? Cloud

  return (
    <>
      <PageHeader eyebrow="คลังภาพ" icon={Mountain} title="คลังฉาก" subtitle={`ฉาก ${scenes.length} แบบ · กรองตามช่วงเวลาของวัน`} />

      <div className="grid items-start gap-6 lg:grid-cols-[200px_minmax(0,1fr)] xl:grid-cols-[200px_minmax(0,1fr)_320px]">
        {/* ช่วงเวลา */}
        <nav aria-label="ช่วงเวลาของฉาก" className="min-w-0 lg:sticky lg:top-20">
          <div className="flex gap-2 overflow-x-auto pb-1 lg:hidden">
            {sceneTimes.map((t) => (
              <Chip key={t.id} active={t.id === time} onClick={() => setTime(t.id)}>{t.label} <span className="text-ink-400">{countOf(t.id)}</span></Chip>
            ))}
          </div>
          <ul className="hidden space-y-1 rounded-2xl border border-ink-700 bg-white p-2 shadow-card lg:block">
            {sceneTimes.map((t) => (
              <li key={t.id}>
                <button onClick={() => setTime(t.id)} aria-current={t.id === time ? 'true' : undefined}
                  className={cn('flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm transition',
                    t.id === time ? 'bg-gold-400/10 font-semibold text-gold-500' : 'text-ink-300 hover:bg-ink-800 hover:text-ink-100')}>
                  {t.label}
                  <span className={cn('rounded-full px-2 py-0.5 text-[11px] tabular-nums', t.id === time ? 'bg-white text-gold-500' : 'bg-ink-800 text-ink-400')}>{countOf(t.id)}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>

        {/* ตารางฉาก */}
        <div className="min-w-0">
          {list.length === 0 ? (
            <EmptyState icon={Mountain} title="ไม่พบฉากในช่วงเวลานี้" />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4">
              {list.map((s) => {
                const Icon = timeIcon[s.time]
                return (
                  <button
                    key={s.id}
                    onClick={() => setSelId(s.id)}
                    aria-pressed={s.id === selId}
                    className={cn(
                      'overflow-hidden rounded-2xl border bg-white text-left shadow-card transition hover:border-ink-500',
                      s.id === selId ? 'border-gold-400 ring-4 ring-gold-400/15' : 'border-ink-700',
                    )}
                  >
                    <span className="relative block aspect-[4/3]" style={{ background: `linear-gradient(180deg, ${s.from}, ${s.to})` }}>
                      <span className="absolute right-2.5 top-2.5 grid h-7 w-7 place-items-center rounded-full bg-black/35 text-white"><Icon size={14} /></span>
                      <span className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/45 to-transparent" />
                    </span>
                    <span className="block p-3">
                      <span className="block truncate text-sm font-medium text-ink-100">{s.name}</span>
                      <span className="mt-0.5 block truncate font-mono text-[11px] text-ink-400">{s.id} · {timeLabel[s.time]}</span>
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* รายละเอียด */}
        <Panel className="lg:col-span-2 xl:sticky xl:top-20 xl:col-span-1" bodyClassName="p-5">
          <div className="mx-auto aspect-[9/16] w-32 rounded-2xl border border-ink-700 shadow-card" style={{ background: `linear-gradient(180deg, ${sel.from}, ${sel.to})` }} />
          <div className="mt-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-display text-lg font-semibold text-ink-100">{sel.name}</h3>
                <div className="font-mono text-xs text-ink-400">{sel.id}</div>
              </div>
              <Badge tone="iris"><SelIcon size={12} /> {timeLabel[sel.time]}</Badge>
            </div>
            <div className="text-xs text-ink-300">หมวด: {sel.category}</div>
            <p className="rounded-lg bg-ink-850 p-3 text-xs leading-relaxed text-ink-400">พรีวิวสีเป็นตัวแทนเท่านั้น ภาพฉากจริงอยู่ในชุด paper-story-pack</p>
          </div>
        </Panel>
      </div>
    </>
  )
}
