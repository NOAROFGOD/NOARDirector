import { useEffect, useRef, useState } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'
import type { Production } from '../../shared/director'
import { toEngine } from '../engine/adapter'
import { applyLook, LOOKS, lookFor, setLook } from '../render/looks'
import { Button, cn } from './ui'
import type { Transport } from '../audio/useAudio'

const FPS = 24
const W = 720
const H = 1280
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const read = (k: string) => {
  try { return Number(localStorage.getItem(k)) || 0 } catch { return 0 }
}
const write = (k: string, v: number) => {
  try { localStorage.setItem(k, String(v)) } catch { /* ที่เก็บเต็มหรือถูกปิด */ }
}

export default function MoviePreview({ production, id, index, onIndex, audio }: {
  production: Production
  id: string
  index: number
  onIndex: (i: number) => void
  audio?: Transport // ตัวเล่นเสียง (ถ้าพัง/ไม่มี ภาพเล่นต่อด้วยนาฬิกาของตัวเอง)
}) {
  // เรียกเสียงแบบกันพัง: ข้อผิดพลาดของเสียงต้องไม่ทำให้ลูปภาพหยุด
  const snd = (fn: (a: Transport) => void) => {
    try { if (audio) fn(audio) } catch (e) { console.error('audio', e) }
  }
  const frameRef = useRef<HTMLIFrameElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const s = useRef({ t: read(`noar-pos:${id}`), drawn: -1, index: -1, cuts: [] as number[], ready: false })
  const [engine, setEngine] = useState(0)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [note, setNote] = useState('')
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [time, setTime] = useState(s.current.t)
  const duration = production.meta.duration
  const [look, setPicked] = useState(() => lookFor(production.meta))

  const shotAt = (t: number) => {
    let i = 0
    while (i + 1 < production.timeline.length && t >= production.timeline[i + 1].start) i++
    return i
  }

  const render = (force = false) => {
    const win = frameRef.current?.contentWindow as any
    const g = canvasRef.current?.getContext('2d')
    if (!s.current.ready || !win || !g) return
    const n = Math.floor(s.current.t * FPS)
    if (!force && n === s.current.drawn) return
    s.current.drawn = n
    const t = n / FPS
    try {
      win.OP.draw(t)
      g.drawImage(win.document.getElementById('cv'), 0, 0, W, H)
      applyLook(g, lookFor(production.meta))
    } catch (e) {
      console.error(e)
      setNote('วาดบางเฟรมไม่สำเร็จ ข้ามเฟรมนั้น')
      return
    }
    // เปลี่ยนฉาก: แผ่นกระดาษกวาดผ่านจอ
    const cut = s.current.cuts.find((c) => Math.abs(t - c) < 0.3)
    if (cut !== undefined) {
      const k = (t - cut + 0.3) / 0.6
      const x = W * 1.25 - k * W * 2.5
      g.fillStyle = '#2a1a12'
      g.beginPath()
      g.moveTo(x + 90, 0); g.lineTo(x + W * 1.25 + 90, 0); g.lineTo(x + W * 1.25 - 90, H); g.lineTo(x - 90, H)
      g.fill()
    }
    setTime(t)
    const i = shotAt(t)
    if (i !== s.current.index) {
      s.current.index = i
      onIndex(i)
    }
  }

  const seek = (t: number) => {
    s.current.t = Math.min(Math.max(t, 0), duration - 1 / FPS)
    write(`noar-pos:${id}`, s.current.t)
    setTime(s.current.t)
    render(true)
    snd((a) => a.seek(s.current.t))
  }

  // โหลดเอนจินครั้งเดียว แล้วคอมไพล์ใหม่เมื่อ Production เปลี่ยน
  useEffect(() => {
    if (!engine) return
    let alive = true
    s.current.ready = false
    const timer = setTimeout(async () => {
      try {
        const win = frameRef.current!.contentWindow as any
        if (!win?.ready) throw new Error('ไม่พบเอนจินที่ /engine')
        await win.ready
        const catalog = win.CATALOG.data()
        let out = toEngine(production, catalog)
        let r = await win.OP.load(out.story, out.timing)
        let warn = ''
        if (r.errors.length) {
          console.warn(r.errors)
          out = toEngine(production, catalog, true)
          r = await win.OP.load(out.story, out.timing)
          warn = 'ข้อมูลบางส่วนใช้ไม่ได้ แสดงแบบฉากและคำบรรยายเท่านั้น'
          if (r.errors.length) throw new Error(r.errors[0])
        }
        if (!alive) return
        s.current.cuts = out.cuts
        s.current.ready = true
        s.current.t = Math.min(s.current.t, duration - 1 / FPS)
        setNote(warn)
        setState('ready')
        render(true)
      } catch (e) {
        console.error(e)
        if (alive) setState('error')
      }
    }, 250)
    return () => { alive = false; clearTimeout(timer) }
  }, [engine, production])

  useEffect(() => {
    if (!playing || state !== 'ready') return
    let raf = 0
    let last = performance.now()
    let saved = last
    snd((a) => a.play(s.current.t, speed))
    const tick = (now: number) => {
      // นาฬิกาเสียงเป็นตัวตั้ง (ภาพตามเสียง) ถ้าใช้ไม่ได้ก็ใช้นาฬิกาภาพเดิม
      let clock: number | null = null
      try { clock = audio ? audio.clock() : null } catch { clock = null }
      if (clock !== null && speed === 1) s.current.t = clock
      else s.current.t += (Math.min(now - last, 250) / 1000) * speed
      last = now
      if (s.current.t >= duration) {
        seek(duration)
        setPlaying(false)
        return
      }
      render()
      if (now - saved > 1000) {
        write(`noar-pos:${id}`, s.current.t)
        saved = now
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); write(`noar-pos:${id}`, s.current.t); snd((a) => a.pause()) }
  }, [playing, speed, state, production])

  useEffect(() => {
    const hide = () => {
      if (document.hidden) { write(`noar-pos:${id}`, s.current.t); setPlaying(false) }
    }
    document.addEventListener('visibilitychange', hide)
    return () => document.removeEventListener('visibilitychange', hide)
  }, [id])

  // เลือกช็อตจากภายนอก -> ข้ามไปช็อตนั้น
  useEffect(() => {
    if (s.current.ready && index !== s.current.index && production.timeline[index]) {
      s.current.index = index
      seek(production.timeline[index].start + 0.6)
    }
  }, [index])

  return (
    <div className="mx-auto w-full max-w-[360px] space-y-3">
      <iframe ref={frameRef} src="/engine/index.html" title="engine" aria-hidden tabIndex={-1}
        onLoad={() => setEngine((n) => n + 1)}
        style={{ position: 'fixed', left: -9999, width: 10, height: 10, opacity: 0 }} />
      <div className="relative overflow-hidden rounded-[24px] bg-black shadow-lift">
        <canvas ref={canvasRef} width={W} height={H} className="block aspect-[9/16] w-full" />
        {state !== 'ready' && (
          <div className="absolute inset-0 grid place-items-center p-6 text-center text-[15px] text-white/80">
            {state === 'loading' ? 'กำลังเตรียมฉาก…' : 'เปิดตัวเล่นไม่ได้ ลองรีเฟรชหน้าเว็บ'}
          </div>
        )}
      </div>
      <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1 pt-1" role="group" aria-label="สไตล์ภาพ">
        {LOOKS.map((l) => (
          <button key={l.id} aria-pressed={look === l.id} onClick={() => { setLook(l.id, production.meta.topic); setPicked(l.id); render(true) }}
            className={cn('shrink-0 rounded-[14px] p-1.5 text-[12px] transition', look === l.id ? 'bg-white text-ink-100 shadow-[0_0_0_2px_#0071e3]' : 'bg-white/60 text-ink-400 hover:bg-white')}>
            <span className="mb-1 block h-8 w-16 rounded-[10px]" style={{ background: l.sw }} />{l.th}
          </button>
        ))}
      </div>
      <input type="range" aria-label="ตำแหน่งเวลา" className="w-full accent-[#0071e3]" min={0} max={duration} step={1 / FPS}
        value={time} onChange={(e) => seek(Number(e.target.value))} />
      <div className="flex items-center justify-between gap-2 text-[13px] text-ink-400">
        <Button size="sm" icon={RotateCcw} aria-label="เริ่มใหม่" onClick={() => seek(0)} />
        <Button variant="primary" size="sm" icon={playing ? Pause : Play} disabled={state !== 'ready'}
          onClick={() => { snd((a) => a.unlock()); if (!playing && s.current.t >= duration - 0.1) seek(0); setPlaying(!playing) }}>
          {playing ? 'หยุด' : 'เล่น'}
        </Button>
        <span className="tabular-nums">{clock(time)} / {clock(duration)}</span>
        <div className="flex gap-1">
          {[0.5, 1, 1.5, 2].map((v) => (
            <button key={v} onClick={() => setSpeed(v)}
              className={cn('rounded-full px-2 py-1 text-[12px] transition', v === speed ? 'bg-ink-100 text-white' : 'hover:bg-ink-700')}>{v}x</button>
          ))}
        </div>
      </div>
      {note && <p role="status" className="text-[13px] text-[#8a4b00]">{note}</p>}
    </div>
  )
}
