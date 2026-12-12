import { useMemo, useState } from 'react'
import { Heart, Search, Users } from 'lucide-react'
import { Badge, Chip, EmptyState, PageHeader, Panel, cn } from '../components/ui'
import { characterCategories, characters, emotions, poses } from '../data/mock'

const countOf = (cat: string) => (cat === 'ทั้งหมด' ? characters.length : characters.filter((c) => c.category === cat).length)

export default function CharacterLibrary() {
  const [cat, setCat] = useState('ทั้งหมด')
  const [q, setQ] = useState('')
  const [selId, setSelId] = useState('monk')
  const [favs, setFavs] = useState<string[]>(['man', 'moon'])

  const list = useMemo(
    () =>
      characters.filter(
        (c) => (cat === 'ทั้งหมด' || c.category === cat) && (c.name + c.id).toLowerCase().includes(q.toLowerCase()),
      ),
    [cat, q],
  )
  const sel = characters.find((c) => c.id === selId)
  const toggleFav = (id: string) =>
    setFavs((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]))
  const canPose = sel?.category === 'คน' || sel?.category === 'ตำนาน'

  return (
    <>
      <PageHeader eyebrow="คลังภาพ" icon={Users} title="คลังตัวละคร" subtitle={`ตัวละครและโมเดล ${characters.length} รายการ · เลือกการ์ดเพื่อดูรายละเอียด`} />

      <div className="grid items-start gap-6 lg:grid-cols-[200px_minmax(0,1fr)] xl:grid-cols-[200px_minmax(0,1fr)_320px]">
        {/* หมวดหมู่ */}
        <nav aria-label="หมวดตัวละคร" className="min-w-0 lg:sticky lg:top-20">
          <div className="flex gap-2 overflow-x-auto pb-1 lg:hidden">
            {characterCategories.map((c) => (
              <Chip key={c} active={c === cat} onClick={() => setCat(c)}>{c} <span className="text-ink-400">{countOf(c)}</span></Chip>
            ))}
          </div>
          <ul className="hidden space-y-1 rounded-2xl border border-ink-700 bg-white p-2 shadow-card lg:block">
            {characterCategories.map((c) => (
              <li key={c}>
                <button onClick={() => setCat(c)} aria-current={c === cat ? 'true' : undefined}
                  className={cn('flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm transition',
                    c === cat ? 'bg-gold-400/10 font-semibold text-gold-500' : 'text-ink-300 hover:bg-ink-800 hover:text-ink-100')}>
                  {c}
                  <span className={cn('rounded-full px-2 py-0.5 text-[11px] tabular-nums', c === cat ? 'bg-white text-gold-500' : 'bg-ink-800 text-ink-400')}>{countOf(c)}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>

        {/* ค้นหา + ตาราง */}
        <div className="min-w-0 space-y-4">
          <div className="relative">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
            <input aria-label="ค้นหาตัวละคร" className="field pl-10" placeholder="ค้นหาชื่อหรือรหัส" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>

          {list.length === 0 ? (
            <EmptyState icon={Search} title="ไม่พบรายการ" hint="ลองเปลี่ยนคำค้นหาหรือเลือกหมวดอื่น" />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {list.map((c) => (
                <div key={c.id} className="relative">
                  <button
                    onClick={() => setSelId(c.id)}
                    aria-pressed={c.id === selId}
                    className={cn(
                      'group w-full rounded-2xl border bg-white p-4 text-center shadow-card transition hover:border-ink-500',
                      c.id === selId ? 'border-gold-400 ring-4 ring-gold-400/15' : 'border-ink-700',
                    )}
                  >
                    <span className="mx-auto grid h-20 w-20 place-items-center rounded-2xl bg-gradient-to-br from-ink-700 to-ink-800 text-5xl transition group-hover:scale-105">{c.emoji}</span>
                    <span className="mt-3 line-clamp-1 block text-sm font-medium text-ink-100">{c.name}</span>
                    <span className="mt-0.5 block font-mono text-[11px] text-ink-400">{c.id}</span>
                  </button>
                  <button aria-label={favs.includes(c.id) ? 'เอาออกจากรายการโปรด' : 'เพิ่มในรายการโปรด'} aria-pressed={favs.includes(c.id)} onClick={() => toggleFav(c.id)}
                    className="absolute right-2.5 top-2.5 rounded-full p-1 text-ink-500 hover:text-red-600">
                    <Heart size={15} className={favs.includes(c.id) ? 'fill-red-400 text-red-600' : ''} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* รายละเอียด */}
        {sel && (
          <Panel className="lg:col-span-2 xl:sticky xl:top-20 xl:col-span-1" bodyClassName="p-0">
            <div className="grid h-40 place-items-center rounded-t-2xl bg-gradient-to-br from-iris-400/20 to-gold-400/20 text-8xl">{sel.emoji}</div>
            <div className="p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-display text-lg font-semibold text-ink-100">{sel.name}</h3>
                  <div className="font-mono text-xs text-ink-400">{sel.id}</div>
                </div>
                <Badge tone="gold">{sel.category}</Badge>
              </div>
              {sel.note && <p className="mt-3 rounded-lg bg-ink-850 p-3 text-xs text-ink-300">{sel.note}</p>}
              {canPose ? (
                <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
                  <div>
                    <div className="text-xs font-medium text-ink-300">อารมณ์</div>
                    <div className="mt-2 flex flex-wrap gap-1.5">{emotions.map((e) => <Badge key={e}>{e}</Badge>)}</div>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-ink-300">ท่าทาง</div>
                    <div className="mt-2 flex flex-wrap gap-1.5">{poses.map((p) => <Badge key={p} tone="iris">{p}</Badge>)}</div>
                  </div>
                </div>
              ) : (
                <p className="mt-5 text-xs text-ink-400">โมเดลนี้เป็นของวาดนิ่ง ใส่ตำแหน่งและขนาดได้ ไม่มีอารมณ์/ท่า</p>
              )}
            </div>
          </Panel>
        )}
      </div>
    </>
  )
}
