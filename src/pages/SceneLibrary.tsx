import { useState } from 'react'
import { Cloud, Moon, Sun, Sunrise, Sunset } from 'lucide-react'
import { Badge, Card, Chip, PageHeader, cn } from '../components/ui'
import { sceneTimes, scenes } from '../data/mock'
import type { TimeOfDay } from '../types'

const timeIcon = { dawn: Sunrise, day: Sun, evening: Sunset, night: Moon } as const
const timeLabel: Record<TimeOfDay, string> = { dawn: 'เช้าตรู่', day: 'กลางวัน', evening: 'เย็น', night: 'กลางคืน' }

export default function SceneLibrary() {
  const [time, setTime] = useState('all')
  const [selId, setSelId] = useState(scenes[0].id)
  const list = scenes.filter((s) => time === 'all' || s.time === time)
  const sel = scenes.find((s) => s.id === selId) ?? scenes[0]
  const SelIcon = timeIcon[sel.time] ?? Cloud

  return (
    <>
      <PageHeader
        title="Scene Library"
        subtitle={`ฉาก ${scenes.length} แบบ`}
      />

      <div className="mb-5 flex flex-wrap gap-2">
        {sceneTimes.map((t) => (
          <Chip key={t.id} active={t.id === time} onClick={() => setTime(t.id)}>
            {t.label}
          </Chip>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((s) => {
            const Icon = timeIcon[s.time]
            return (
              <Card
                key={s.id}
                onClick={() => setSelId(s.id)}
                className={cn(
                  'overflow-hidden transition hover:border-ink-500',
                  s.id === selId && 'border-gold-400/60 shadow-glow',
                )}
              >
                <div
                  className="relative aspect-[16/10]"
                  style={{ background: `linear-gradient(180deg, ${s.from}, ${s.to})` }}
                >
                  <div className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-black/35 text-white">
                    <Icon size={15} />
                  </div>
                  <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/45 to-transparent" />
                </div>
                <div className="p-4">
                  <div className="text-sm font-medium text-white">
                    {s.name} <span className="text-ink-400">· {timeLabel[s.time]}</span>
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-ink-400">{s.id}</div>
                </div>
              </Card>
            )
          })}
        </div>

        <Card className="h-fit overflow-hidden xl:sticky xl:top-8">
          <div
            className="mx-auto mt-6 aspect-[9/16] w-40 rounded-2xl border border-white/10"
            style={{ background: `linear-gradient(180deg, ${sel.from}, ${sel.to})` }}
          />
          <div className="space-y-3 p-6">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-semibold text-white">{sel.name}</h3>
                <div className="font-mono text-xs text-ink-400">{sel.id}</div>
              </div>
              <Badge tone="iris">
                <SelIcon size={12} /> {timeLabel[sel.time]}
              </Badge>
            </div>
            <div className="text-xs text-ink-300">หมวด: {sel.category}</div>
            <p className="text-xs text-ink-400">พรีวิวสีเป็นตัวแทนเท่านั้น ภาพฉากจริงอยู่ในชุด paper-story-pack</p>
          </div>
        </Card>
      </div>
    </>
  )
}
