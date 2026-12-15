import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Pause, Play, Plus, Trash2 } from 'lucide-react'
import { deleteProject, listProjects, loadProject, toDraft, type ProjectRow } from '../api'
import { FrameSource } from '../render/frames'
import { useDraft } from '../store'
import { Button, cn } from './ui'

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
  return { rows, error, open, remove, create: () => nav('/create') }
}

export function Poster({ row, onOpen, className }: { row: ProjectRow; onOpen: () => void; className?: string }) {
  return (
    <button type="button" onClick={onOpen} className={cn('group relative block aspect-[9/16] w-full overflow-hidden rounded-[28px] bg-ink-700 text-left shadow-lift', className)}>
      <Cover row={row} />
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-5 pt-20 text-white">
        <span className="line-clamp-2 block text-[17px] font-semibold leading-snug">{row.title}</span>
        <span className="mt-1 block text-[13px] text-white/75">{row.shots} ช็อต · {new Date(row.updated).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}</span>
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

/** ผลงานล่าสุด: โปสเตอร์ตรงกลางเด่น ข้างๆ จางลง เลื่อนได้ มีจุดบอกตำแหน่งและปุ่มหยุดเล่นอัตโนมัติ */
export function Carousel() {
  const { rows, error, open, create } = useProjects()
  const list = rows?.slice(0, 8) ?? []
  const box = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  const [hold, setHold] = useState(false)
  const [paused, setPaused] = useState(false)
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
    if (hold || paused || list.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setTimeout(() => go(at + 1), 4500)
    return () => clearTimeout(t)
  }, [at, hold, paused, list.length])

  if (!list.length) return <Empty error={error} loading={!rows} onCreate={create} />
  const round = 'grid h-9 w-9 place-items-center rounded-full bg-ink-700/70 text-ink-200 transition hover:bg-ink-600/70'
  return (
    <section aria-label="ผลงานล่าสุด" aria-roledescription="carousel" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onTouchStart={() => setHold(true)}>
      <div ref={box} onScroll={onScroll} className="no-scrollbar flex snap-x snap-mandatory gap-5 overflow-x-auto px-[calc(50%_-_min(31vw,150px))] pb-8 pt-2">
        {list.map((r, i) => (
          <div key={r.id} className={cn('w-[62vw] max-w-[300px] shrink-0 snap-center transition duration-500 ease-out', i === at ? 'scale-100' : 'scale-[.88] opacity-45')}>
            <Poster row={r} onOpen={() => (i === at ? open(r.id) : go(i))} />
          </div>
        ))}
      </div>
      <div className="flex items-center justify-center gap-3">
        <button type="button" aria-label="ก่อนหน้า" className={round} onClick={() => go(at - 1)}><ChevronLeft size={17} /></button>
        <div className="flex items-center gap-2 rounded-full bg-ink-700/70 px-4 py-3">
          {list.map((r, i) => <button key={r.id} type="button" aria-label={r.title} aria-current={i === at} onClick={() => go(i)} className={cn('h-1.5 rounded-full transition-all duration-300', i === at ? 'w-6 bg-ink-100' : 'w-1.5 bg-ink-500/60')} />)}
        </div>
        <button type="button" aria-label="ถัดไป" className={round} onClick={() => go(at + 1)}><ChevronRight size={17} /></button>
        <button type="button" aria-label={paused ? 'เล่นอัตโนมัติ' : 'หยุดเล่นอัตโนมัติ'} aria-pressed={paused} className={round} onClick={() => setPaused((v) => !v)}>{paused ? <Play size={14} /> : <Pause size={14} />}</button>
      </div>
      {error && <p role="alert" className="mt-3 text-center text-[14px] text-[#d70015]">{error}</p>}
    </section>
  )
}

export function Gallery() {
  const { rows, error, open, remove, create } = useProjects()
  if (!rows?.length) return <Empty error={error} loading={!rows} onCreate={create} />
  const [latest, ...rest] = rows
  return (
    <div className="space-y-6">
      {error && <p role="alert" className="text-center text-[14px] text-[#d70015]">{error}</p>}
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
      {!!rest.length && (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">
          {rest.map((r) => (
            <li key={r.id} className="relative">
              <Poster row={r} onOpen={() => open(r.id)} />
              <button type="button" aria-label={`ลบ ${r.title}`} onClick={() => remove(r)} className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-black/45 text-white backdrop-blur transition hover:bg-black/70"><Trash2 size={14} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
