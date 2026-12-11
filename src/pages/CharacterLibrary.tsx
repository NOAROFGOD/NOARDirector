import { useMemo, useState } from 'react'
import { Heart, Search } from 'lucide-react'
import { Badge, Card, Chip, PageHeader, cn } from '../components/ui'
import { characterCategories, characters, emotions, poses } from '../data/mock'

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

  return (
    <>
      <PageHeader
        title="Character Library"
        subtitle={`ตัวละครและโมเดล ${characters.length} รายการ`}
      />

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-72">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
          <input
            className="field pl-10"
            placeholder="ค้นหาชื่อหรือรหัส"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {characterCategories.map((c) => (
            <Chip key={c} active={c === cat} onClick={() => setCat(c)}>
              {c}
            </Chip>
          ))}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {list.map((c) => (
            <Card
              key={c.id}
              onClick={() => setSelId(c.id)}
              className={cn(
                'group relative p-4 text-center transition hover:border-ink-500',
                c.id === selId && 'border-gold-400/60 shadow-glow',
              )}
            >
              <button
                aria-label="ชอบ"
                onClick={(e) => {
                  e.stopPropagation()
                  toggleFav(c.id)
                }}
                className="absolute right-2.5 top-2.5 text-ink-500 hover:text-red-300"
              >
                <Heart size={15} className={favs.includes(c.id) ? 'fill-red-400 text-red-400' : ''} />
              </button>
              <div className="mx-auto grid h-20 w-20 place-items-center rounded-2xl bg-gradient-to-br from-ink-600 to-ink-800 text-5xl transition group-hover:scale-105">
                {c.emoji}
              </div>
              <div className="mt-3 line-clamp-1 text-sm font-medium text-white">{c.name}</div>
              <div className="mt-0.5 font-mono text-[11px] text-ink-400">{c.id}</div>
            </Card>
          ))}
          {list.length === 0 && <div className="col-span-full py-16 text-center text-sm text-ink-400">ไม่พบรายการ</div>}
        </div>

        {sel && (
          <Card className="h-fit p-6 xl:sticky xl:top-8">
            <div className="grid h-40 place-items-center rounded-2xl bg-gradient-to-br from-iris-600/30 to-gold-500/20 text-8xl">
              {sel.emoji}
            </div>
            <div className="mt-4 flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-semibold text-white">{sel.name}</h3>
                <div className="font-mono text-xs text-ink-400">{sel.id}</div>
              </div>
              <Badge tone="gold">{sel.category}</Badge>
            </div>
            {sel.note && <p className="mt-3 rounded-lg bg-ink-850 p-3 text-xs text-ink-300">{sel.note}</p>}
            {sel.category === 'คน' || sel.category === 'ตำนาน' ? (
              <>
                <div className="mt-5 text-xs font-medium text-ink-300">อารมณ์</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {emotions.map((e) => (
                    <Badge key={e}>{e}</Badge>
                  ))}
                </div>
                <div className="mt-4 text-xs font-medium text-ink-300">ท่าทาง</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {poses.map((p) => (
                    <Badge key={p} tone="iris">
                      {p}
                    </Badge>
                  ))}
                </div>
              </>
            ) : (
              <p className="mt-5 text-xs text-ink-400">โมเดลนี้เป็นของวาดนิ่ง ใส่ตำแหน่งและขนาดได้ ไม่มีอารมณ์/ท่า</p>
            )}
          </Card>
        )}
      </div>
    </>
  )
}
