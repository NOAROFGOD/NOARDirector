import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Play, Plus, Trash2 } from 'lucide-react'
import { deleteProject, listProjects, loadProject, toDraft, type ProjectRow } from '../api'
import { FrameSource } from '../render/frames'
import { useDraft } from '../store'
import { cn } from './ui'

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
    : <span className="absolute inset-0 grid place-items-center bg-gradient-to-br from-gold-400 to-iris-600 text-5xl font-bold text-[#fff]">{row.title.slice(0, 1)}</span>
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
  return { rows, error, open, remove, create: () => nav('/create') }
}

export function Poster({ row, onOpen, className }: { row: ProjectRow; onOpen: () => void; className?: string }) {
  return (
    <button type="button" onClick={onOpen} className={cn('group relative block aspect-[9/16] w-full overflow-hidden rounded-3xl bg-ink-700 text-left shadow-pop', className)}>
      <Cover row={row} />
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-4 pt-16 text-[#fff]">
        <span className="line-clamp-2 block text-sm font-semibold leading-snug">{row.title}</span>
        <span className="mt-1 block text-xs opacity-75">{row.shots} ช็อต · {new Date(row.updated).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}</span>
      </span>
    </button>
  )
}

function Empty({ error, loading, onCreate }: { error: string; loading: boolean; onCreate: () => void }) {
  if (error || loading) return <p role="status" className="py-16 text-center text-sm text-ink-400">{error || 'กำลังโหลด…'}</p>
  return (
    <button type="button" onClick={onCreate} className="flex w-full flex-col items-center gap-2 rounded-3xl bg-gradient-to-br from-gold-500 to-iris-600 px-6 py-16 text-[#fff]">
      <Plus size={30} /><span className="text-lg font-semibold">สร้างหนังเรื่องแรกของคุณ</span>
    </button>
  )
}

export function Carousel() {
  const { rows, error, open, create } = useProjects()
  const list = rows?.slice(0, 8) ?? []
  const box = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  const [hold, setHold] = useState(false)
  const go = (i: number) => {
    const b = box.current
    const el = b?.children[(i + list.length) % list.length] as HTMLElement | undefined
    if (b && el) b.scrollTo({ left: el.offsetLeft - (b.clientWidth - el.clientWidth) / 2, behavior: 'smooth' })
  }
  const onScroll = () => {
    const b = box.current!
    const mid = b.scrollLeft + b.clientWidth / 2
    const gaps = [...b.children].map((c) => Math.abs((c as HTMLElement).offsetLeft + c.clientWidth / 2 - mid))
    setAt(gaps.indexOf(Math.min(...gaps)))
  }
  useEffect(() => {
    if (hold || list.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setTimeout(() => go(at + 1), 4000)
    return () => clearTimeout(t)
  }, [at, hold, list.length])

  if (!list.length) return <Empty error={error} loading={!rows} onCreate={create} />
  const arrow = 'grid h-9 w-9 place-items-center rounded-full border border-ink-700 bg-white text-ink-200'
  return (
    <section aria-label="ผลงานล่าสุด" aria-roledescription="carousel" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onTouchStart={() => setHold(true)}>
      <div ref={box} onScroll={onScroll} className="relative flex snap-x snap-mandatory gap-4 overflow-x-auto px-[18%] py-4 [scrollbar-width:none] sm:px-[34%]">
        {list.map((r, i) => (
          <div key={r.id} className={cn('w-full shrink-0 snap-center transition duration-500', i === at ? 'scale-100' : 'scale-90 opacity-50')}>
            <Poster row={r} onOpen={() => (i === at ? open(r.id) : go(i))} />
          </div>
        ))}
      </div>
      <div className="flex items-center justify-center gap-3">
        <button type="button" aria-label="ก่อนหน้า" className={arrow} onClick={() => go(at - 1)}><ChevronLeft size={16} /></button>
        <div className="flex gap-1.5">
          {list.map((r, i) => <button key={r.id} type="button" aria-label={r.title} onClick={() => go(i)} className={cn('h-1.5 rounded-full transition-all', i === at ? 'w-6 bg-gold-500' : 'w-1.5 bg-ink-600')} />)}
        </div>
        <button type="button" aria-label="ถัดไป" className={arrow} onClick={() => go(at + 1)}><ChevronRight size={16} /></button>
      </div>
      {error && <p role="alert" className="mt-2 text-center text-sm text-red-700">{error}</p>}
    </section>
  )
}

export function Gallery() {
  const { rows, error, open, remove, create } = useProjects()
  if (!rows?.length) return <Empty error={error} loading={!rows} onCreate={create} />
  const [latest, ...rest] = rows
  return (
    <div className="space-y-8">
      {error && <p role="alert" className="text-center text-sm text-red-700">{error}</p>}
      <section className="flex flex-col items-center gap-5 rounded-3xl border border-ink-700 bg-white p-5 sm:flex-row sm:p-8">
        <Poster row={latest} onOpen={() => open(latest.id)} className="max-w-[240px] shrink-0" />
        <div className="min-w-0 text-center sm:text-left">
          <p className="text-sm text-gold-500">ทำล่าสุด</p>
          <h2 className="mt-1 break-words text-2xl font-bold text-ink-100">{latest.title}</h2>
          <div className="mt-4 flex justify-center gap-2 sm:justify-start">
            <button type="button" onClick={() => open(latest.id)} className="inline-flex items-center gap-2 rounded-full bg-gold-500 px-6 py-2.5 text-sm font-semibold text-white"><Play size={15} /> เปิดทำต่อ</button>
            <button type="button" aria-label="ลบ" onClick={() => remove(latest)} className="rounded-full border border-ink-700 p-2.5 text-ink-400"><Trash2 size={16} /></button>
          </div>
        </div>
      </section>
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {rest.map((r) => (
          <li key={r.id} className="relative">
            <Poster row={r} onOpen={() => open(r.id)} />
            <button type="button" aria-label={`ลบ ${r.title}`} onClick={() => remove(r)} className="absolute right-2 top-2 rounded-full bg-black/50 p-2 text-[#fff]"><Trash2 size={14} /></button>
          </li>
        ))}
      </ul>
    </div>
  )
}
