import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckSquare, Download, LayoutGrid, List, Play, Plus, Search, Star, Trash2 } from 'lucide-react'
import { deleteProject, listProjects, loadProject, toDraft, type ProjectRow } from '../api'
import { FrameSource } from '../render/frames'
import { useDraft } from '../store'
import { Button, Chip, cn } from './ui'
import { useToast } from '../lib/toast'
import { readJson, readPins, saveText, togglePin, writeJson } from '../lib/prefs'
import { relTime, toCsv } from '../lib/script'

const msg = (e: unknown) => (e instanceof Error ? e.message : 'เกิดข้อผิดพลาด')
const memo = new Map<string, string>()
let queue: Promise<unknown> = Promise.resolve() // วาดปกทีละเรื่อง ไม่เปิดเอนจินพร้อมกันหลายตัว

async function paint(r: ProjectRow) {
  const key = `noar-cover:${r.id}:${r.updated}`
  let url = memo.get(key)
  try { url ||= localStorage.getItem(key) ?? undefined } catch { /* ไม่มีที่เก็บ */ }
  if (url) return url
  const src = new FrameSource()
  try {
    await src.init((await loadProject(r.id)).production)
    src.draw(36, 24) // เฟรมที่ 1.5 วินาที
    const c = document.createElement('canvas')
    c.width = 360; c.height = 640
    c.getContext('2d')!.drawImage(src.canvas, 0, 0, 360, 640)
    url = c.toDataURL('image/jpeg', 0.8)
    memo.set(key, url)
    try { localStorage.setItem(key, url) } catch { /* ที่เก็บเต็ม */ }
    return url
  } finally { src.dispose() }
}

function Cover({ row }: { row: ProjectRow }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    let alive = true
    queue = queue.then(async () => { if (alive) { const u = await paint(row); if (alive) setUrl(u) } }).catch((e) => console.warn(e))
    return () => { alive = false }
  }, [row.id, row.updated])
  return url
    ? <img src={url} alt="" className="absolute inset-0 h-full w-full object-cover" />
    : <span className="absolute inset-0 grid place-items-center bg-gradient-to-br from-[#2997ff] to-[#bf5af2] text-6xl font-semibold text-white">{row.title.slice(0, 1)}</span>
}

export function useProjects() {
  const [rows, setRows] = useState<ProjectRow[] | null>(null)
  const [error, setError] = useState('')
  const nav = useNavigate()
  const { setDraft } = useDraft()
  useEffect(() => { listProjects().then((r) => setRows(r.projects ?? [])).catch((e) => setError(msg(e))) }, [])
  const open = async (id: string) => {
    try { const p = await loadProject(id); setDraft(toDraft(p.id, p.production)); nav('/story') } catch (e) { setError(msg(e)) }
  }
  const remove = async (r: ProjectRow) => {
    if (!window.confirm(`ลบ "${r.title}" ?`)) return
    try { await deleteProject(r.id); setRows((x) => x!.filter((y) => y.id !== r.id)) } catch (e) { setError(msg(e)) }
  }
  /** ลบหลายเรื่องพร้อมกัน ถามยืนยันครั้งเดียว คืนจำนวนที่ลบสำเร็จ */
  const removeMany = async (list: ProjectRow[]) => {
    if (!list.length || !window.confirm(`ลบ ${list.length} เรื่อง? การลบย้อนกลับไม่ได้`)) return 0
    const res = await Promise.allSettled(list.map((r) => deleteProject(r.id)))
    const gone = new Set(list.filter((_, i) => res[i].status === 'fulfilled').map((r) => r.id))
    setRows((x) => x && x.filter((y) => !gone.has(y.id)))
    if (gone.size < list.length) setError(`ลบไม่สำเร็จ ${list.length - gone.size} เรื่อง`)
    return gone.size
  }
  return { rows, error, open, remove, removeMany, create: () => nav('/create') }
}

export function Poster({ row, onOpen, className }: { row: ProjectRow; onOpen: () => void; className?: string }) {
  return (
    <button type="button" onClick={onOpen} className={cn('group relative block aspect-[9/16] w-full overflow-hidden rounded-[28px] bg-ink-700 text-left shadow-lift', className)}>
      <Cover row={row} />
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-5 pt-20 text-white">
        <span className="line-clamp-2 block text-[17px] font-semibold leading-snug">{row.title}</span>
        <span className="mt-1 block text-[13px] text-white/75">{row.shots} ช็อต · {relTime(row.updated)}</span>
      </span>
    </button>
  )
}

function Empty({ error, loading, onCreate }: { error: string; loading: boolean; onCreate: () => void }) {
  if (error || loading) return <p role="status" className="py-24 text-center text-[15px] text-ink-400">{error || 'กำลังโหลด…'}</p>
  return (
    <div className="flex flex-col items-center gap-5 rounded-card bg-ink-800 px-6 py-20 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-full bg-white text-gold-500"><Plus size={30} strokeWidth={1.6} /></span>
      <div>
        <h2 className="text-[28px] font-semibold leading-snug tracking-[-0.005em]">เริ่มหนังเรื่องแรกของคุณ</h2>
        <p className="mt-1 text-[17px] text-ink-400">ใส่ไอเดียสั้นๆ แล้วให้ AI เขียนบทและจัดภาพให้</p>
      </div>
      <Button variant="primary" onClick={onCreate}>สร้างหนังใหม่</Button>
    </div>
  )
}

type Sort = 'new' | 'old' | 'name' | 'shots'
const SORTS: [Sort, string][] = [['new', 'ล่าสุด'], ['old', 'เก่าสุด'], ['name', 'ชื่อ ก-ฮ'], ['shots', 'ช็อตมากสุด']]
type View = 'grid' | 'list'

export function Gallery() {
  const { rows, error, open, remove, removeMany, create } = useProjects()
  const toast = useToast()
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<Sort>('new')
  const [genre, setGenre] = useState('')
  const [pins, setPins] = useState<string[]>(readPins)
  const [onlyPins, setOnlyPins] = useState(false)
  const [view, setView] = useState<View>(() => (readJson<string>('noar.galleryView', 'grid') === 'list' ? 'list' : 'grid'))
  const [selecting, setSelecting] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const search = useRef<HTMLInputElement>(null)

  // "/" โฟกัสช่องค้นหา
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) { e.preventDefault(); search.current?.focus() }
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])

  const genres = useMemo(() => [...new Set((rows ?? []).map((r) => r.genre).filter(Boolean))], [rows])
  const list = useMemo(() => {
    const key = q.trim().toLowerCase()
    const out = (rows ?? []).filter((r) => (!genre || r.genre === genre) && (!onlyPins || pins.includes(r.id)) && (!key || r.title.toLowerCase().includes(key)))
    const by: Record<Sort, (a: ProjectRow, b: ProjectRow) => number> = {
      new: (a, b) => b.updated.localeCompare(a.updated),
      old: (a, b) => a.updated.localeCompare(b.updated),
      name: (a, b) => a.title.localeCompare(b.title, 'th'),
      shots: (a, b) => b.shots - a.shots,
    }
    // เรื่องที่ปักหมุดขึ้นก่อนเสมอ ภายในกลุ่มเรียงตามที่เลือก
    return [...out].sort((a, b) => Number(pins.includes(b.id)) - Number(pins.includes(a.id)) || by[sort](a, b))
  }, [rows, q, sort, genre, pins, onlyPins])
  if (!rows?.length) return <Empty error={error} loading={!rows} onCreate={create} />

  const pin = (r: ProjectRow) => { const next = togglePin(r.id); setPins(next); toast(next.includes(r.id) ? 'ปักหมุดแล้ว' : 'เลิกปักหมุดแล้ว', 'info') }
  const pickView = (v: View) => { setView(v); writeJson('noar.galleryView', v) }
  const toggle = (id: string) => setPicked((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]))
  const exitSelect = () => { setSelecting(false); setPicked([]) }
  const bulkDelete = async () => {
    const n = await removeMany(rows.filter((r) => picked.includes(r.id)))
    if (n) { toast(`ลบ ${n} เรื่องแล้ว`); exitSelect() }
  }
  const exportCsv = () => {
    saveText('noar-projects.csv', toCsv([['ชื่อเรื่อง', 'แนว', 'ช็อต', 'แก้ไขล่าสุด'], ...list.map((r) => [r.title, r.genre, r.shots, r.updated])]), 'text/csv;charset=utf-8')
    toast(`ส่งออก ${list.length} เรื่องเป็น CSV`)
  }
  const click = (r: ProjectRow) => (selecting ? toggle(r.id) : open(r.id))

  // การ์ดใหญ่ "ทำล่าสุด" แสดงเฉพาะตอนยังไม่ค้นหา/กรอง เรียงตามล่าสุด และไม่ได้อยู่ในโหมดเลือก
  const plain = !q.trim() && !genre && !onlyPins && sort === 'new' && !selecting && view === 'grid' && !pins.length
  const latest = plain ? list[0] : undefined
  const rest = plain ? list.slice(1) : list
  const iconBtn = (on: boolean) => cn('grid h-9 w-9 place-items-center rounded-full transition', on ? 'bg-ink-100 text-white' : 'bg-ink-800 text-ink-300 hover:bg-ink-700')

  const filters = (
    <div className="space-y-3">
      <label className="relative block">
        <span className="sr-only">ค้นหาหนัง</span>
        <Search size={16} aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-500" />
        <input ref={search} type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') { setQ(''); search.current?.blur() } }} placeholder="ค้นหาชื่อเรื่อง  ( กด / เพื่อพิมพ์ค้นหา )"
          className="w-full rounded-full bg-ink-800 py-3 pl-11 pr-4 text-[15px] text-ink-100 outline-none transition placeholder:text-ink-500 focus:shadow-glow" />
      </label>
      <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label="เรียงลำดับ">
        {SORTS.map(([v, label]) => <Chip key={v} active={sort === v} onClick={() => setSort(v)}>{label}</Chip>)}
        <Chip active={onlyPins} onClick={() => setOnlyPins((v) => !v)}>★ เฉพาะที่ปักหมุด</Chip>
      </div>
      {genres.length > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label="กรองตามแนวเรื่อง">
          <Chip active={!genre} onClick={() => setGenre('')}>ทุกแนว</Chip>
          {genres.map((g) => <Chip key={g} active={genre === g} onClick={() => setGenre(g === genre ? '' : g)}>{g}</Chip>)}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <p role="status" className="mr-2 text-[13px] text-ink-400">แสดง {list.length} จาก {rows.length} เรื่อง</p>
        <button type="button" aria-label="มุมมองกริด" aria-pressed={view === 'grid'} onClick={() => pickView('grid')} className={iconBtn(view === 'grid')}><LayoutGrid size={16} /></button>
        <button type="button" aria-label="มุมมองรายการ" aria-pressed={view === 'list'} onClick={() => pickView('list')} className={iconBtn(view === 'list')}><List size={16} /></button>
        <button type="button" aria-label="เลือกหลายรายการ" aria-pressed={selecting} onClick={() => (selecting ? exitSelect() : setSelecting(true))} className={iconBtn(selecting)}><CheckSquare size={16} /></button>
        <button type="button" aria-label="ส่งออกรายการเป็น CSV" disabled={!list.length} onClick={exportCsv} className={cn(iconBtn(false), 'disabled:opacity-40')}><Download size={16} /></button>
      </div>
      {selecting && (
        <div className="flex flex-wrap items-center justify-center gap-3 rounded-full bg-ink-800 px-5 py-2.5 text-[14px]">
          <span>เลือกแล้ว {picked.length} เรื่อง</span>
          <button type="button" className="text-gold-300 hover:underline" onClick={() => setPicked(list.map((r) => r.id))}>เลือกทั้งหมดที่แสดง</button>
          <button type="button" className="text-gold-300 hover:underline" onClick={() => setPicked([])}>ล้างการเลือก</button>
          <button type="button" disabled={!picked.length} onClick={bulkDelete} className="inline-flex items-center gap-1.5 text-[#d70015] hover:underline disabled:opacity-40"><Trash2 size={14} /> ลบที่เลือก</button>
        </div>
      )}
    </div>
  )

  const star = (r: ProjectRow, cls: string) => (
    <button type="button" aria-label={pins.includes(r.id) ? `เลิกปักหมุด ${r.title}` : `ปักหมุด ${r.title}`} aria-pressed={pins.includes(r.id)} onClick={() => pin(r)}
      className={cn('grid h-8 w-8 place-items-center rounded-full backdrop-blur transition', pins.includes(r.id) ? 'bg-[#ff9f0a] text-white' : 'bg-black/45 text-white hover:bg-black/70', cls)}>
      <Star size={14} fill={pins.includes(r.id) ? 'currentColor' : 'none'} />
    </button>
  )

  return (
    <div className="space-y-6">
      <div className="mx-auto max-w-page">{filters}</div>
      {error && <p role="alert" className="text-center text-[14px] text-[#d70015]">{error}</p>}
      {!list.length && <p className="py-16 text-center text-[15px] text-ink-400">ไม่พบหนังที่ตรงกับเงื่อนไข</p>}
      {latest && (
        <section className="flex flex-col items-center gap-8 rounded-card bg-ink-800 p-6 sm:flex-row sm:gap-12 sm:p-12">
          <Poster row={latest} onOpen={() => open(latest.id)} className="max-w-[240px] shrink-0" />
          <div className="min-w-0 text-center sm:text-left">
            <p className="text-[14px] text-ink-400">ทำล่าสุด · {new Date(latest.updated).toLocaleDateString('th-TH', { dateStyle: 'medium' })}</p>
            <h2 className="mt-2 break-words text-[32px] font-semibold leading-[1.2] tracking-[-0.005em] sm:text-[40px]">{latest.title}</h2>
            <p className="mt-2 text-[17px] text-ink-400">{latest.shots} ช็อต</p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-5 sm:justify-start">
              <Button variant="primary" icon={Play} onClick={() => open(latest.id)}>เปิดทำต่อ</Button>
              <button type="button" aria-label={`ลบ ${latest.title}`} onClick={() => remove(latest)} className="inline-flex items-center gap-1.5 text-[15px] text-[#d70015] transition hover:underline"><Trash2 size={15} /> ลบ</button>
            </div>
          </div>
        </section>
      )}
      {!!rest.length && view === 'grid' && (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">
          {rest.map((r) => (
            <li key={r.id} className={cn('relative rounded-[30px]', selecting && picked.includes(r.id) && 'ring-4 ring-gold-500')}>
              <Poster row={r} onOpen={() => click(r)} />
              {selecting
                ? <span aria-hidden className={cn('absolute left-3 top-3 grid h-7 w-7 place-items-center rounded-full text-[14px] text-white', picked.includes(r.id) ? 'bg-gold-500' : 'bg-black/45')}>{picked.includes(r.id) ? '✓' : ''}</span>
                : <>
                    {star(r, 'absolute left-3 top-3')}
                    <button type="button" aria-label={`ลบ ${r.title}`} onClick={() => remove(r)} className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-black/45 text-white backdrop-blur transition hover:bg-black/70"><Trash2 size={14} /></button>
                  </>}
            </li>
          ))}
        </ul>
      )}
      {!!rest.length && view === 'list' && (
        <ul className="mx-auto max-w-page divide-y divide-ink-700 overflow-hidden rounded-tile bg-ink-800">
          {rest.map((r) => (
            <li key={r.id} className={cn('flex items-center gap-3 px-4 py-3 sm:px-6', selecting && picked.includes(r.id) && 'bg-gold-500/10')}>
              {selecting && <input type="checkbox" aria-label={`เลือก ${r.title}`} checked={picked.includes(r.id)} onChange={() => toggle(r.id)} className="h-4 w-4" />}
              <button type="button" onClick={() => click(r)} className="min-w-0 flex-1 text-left">
                <span className="block truncate text-[16px] font-medium text-ink-100">{pins.includes(r.id) && <span className="mr-1 text-[#ff9f0a]">★</span>}{r.title}</span>
                <span className="block text-[13px] text-ink-400">{r.genre} · {r.shots} ช็อต · {relTime(r.updated)}</span>
              </button>
              {!selecting && <>
                {star(r, '')}
                <button type="button" aria-label={`ลบ ${r.title}`} onClick={() => remove(r)} className="grid h-8 w-8 place-items-center rounded-full text-[#d70015] transition hover:bg-[#d70015]/10"><Trash2 size={15} /></button>
              </>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Dashboard: สถิติรวม + ผลงานล่าสุด 4 เรื่องแบบกริด (เป็นกริด) */
export function RecentWorks() {
  const { rows, error, open, create } = useProjects()
  if (!rows?.length) return error ? <p role="alert" className="py-8 text-center text-[14px] text-[#d70015]">{error}</p> : rows ? <Empty error="" loading={false} onCreate={create} /> : null
  const recent = rows.slice(0, 4)
  const shots = rows.reduce((n, r) => n + r.shots, 0)
  const last = rows.reduce((a, r) => (r.updated > a ? r.updated : a), rows[0].updated)
  return (
    <div className="mx-auto max-w-wide space-y-6 px-5 text-left">
      <h2 className="text-center text-[28px] font-semibold leading-snug tracking-[-0.005em] sm:text-h2">ทำต่อจากเรื่องล่าสุด</h2>
      <ul className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
        {recent.map((r) => <li key={r.id}><Poster row={r} onOpen={() => open(r.id)} /></li>)}
      </ul>
      <div className="grid grid-cols-3 gap-px overflow-hidden rounded-tile bg-ink-700 text-center">
        {([['หนังทั้งหมด', rows.length.toLocaleString()], ['ช็อตรวม', shots.toLocaleString()], ['แก้ไขล่าสุด', new Date(last).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })]] as const).map(([k, v]) => (
          <div key={k} className="bg-ink-800 px-3 py-5 sm:py-6">
            <div className="text-[24px] font-semibold leading-none text-ink-100 sm:text-[32px]">{v}</div>
            <div className="mt-2 text-[13px] text-ink-400">{k}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
