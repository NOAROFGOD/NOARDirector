import { useEffect, useMemo, useRef, useState } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'
import type { Production } from '../../shared/director'
import { toEngine } from '../engine/adapter'
import { applyLook, LOOKS, lookFor, setLook } from '../render/looks'
import { Button, cn } from './ui'
import type { Transport } from '../audio/useAudio'
import { auditContactSheet, type PixelAudit } from '../render/visual-feedback'
import { ScanEye, Download, ShieldCheck, FileJson } from 'lucide-react'
import { auditProduction, visualReviewSignature } from '../../shared/production-audit'
import { buildCharacterDna } from '../../shared/advanced-audit'
import { call } from '../api'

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

export default function MoviePreview({ production, id, index, onIndex, audio, onProductionUpdated }: {
  production: Production
  id: string
  index: number
  onIndex: (i: number) => void
  audio?: Transport // ตัวเล่นเสียง (ถ้าพัง/ไม่มี ภาพเล่นต่อด้วยนาฬิกาของตัวเอง)
  onProductionUpdated?: (production: Production) => void
}) {
  // เรียกเสียงแบบกันพัง: ข้อผิดพลาดของเสียงต้องไม่ทำให้ลูปภาพหยุด
  const snd = (fn: (a: Transport) => void) => {
    try { if (audio) fn(audio) } catch (e) { console.error('audio', e) }
  }
  const frameRef = useRef<HTMLIFrameElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const s = useRef({ t: read(`noar-pos:${id}`), drawn: -1, index: -1, cuts: [] as number[], ready: false, uiAt: 0 })
  const [engine, setEngine] = useState(0)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [note, setNote] = useState('')
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [time, setTime] = useState(s.current.t)
  const duration = production.meta.duration
  const [look, setPicked] = useState(() => lookFor(production.meta))
  const [pixelAudit, setPixelAudit] = useState<PixelAudit | null>(null)
  const [auditing, setAuditing] = useState(false)
  const [museReview, setMuseReview] = useState<any>(null)
  const [museReviewing, setMuseReviewing] = useState(false)
  const productionAudit = useMemo(() => auditProduction(production), [production])
  const characterDna = useMemo(() => buildCharacterDna(production.vector?.art), [production.vector?.art])

  const shotAt = (t: number) => {
    let i = 0
    while (i + 1 < production.timeline.length && t >= production.timeline[i + 1].start) i++
    return i
  }

  const render = (force = false, activeLook = look) => {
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
      applyLook(g, activeLook)
    } catch (e) {
      console.error(e)
      s.current.drawn = -1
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
    const uiNow = performance.now()
    if (uiNow - s.current.uiAt >= 200) { setTime(t); s.current.uiAt = uiNow }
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
        const out = toEngine(production)
        const r = await win.OP.load(out.story, out.timing)
        const warn = production.vector ? '' : 'โปรเจกต์นี้ยังไม่มีภาพจาก AI แสดงเฉพาะคำบรรยาย'
        if (r.errors.length) throw new Error(r.errors[0])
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

  const runPixelAudit = async () => {
    const win = frameRef.current?.contentWindow as any
    if (!s.current.ready || !win?.OP || !canvasRef.current) return
    setAuditing(true); setPixelAudit(null)
    const previous = s.current.t
    try {
      const count = Math.min(production.timeline.length, 36)
      const frames: HTMLCanvasElement[] = []
      const shotNumbers: number[] = []
      const selected = Array.from({ length: count }, (_, i) => count === 1 ? 0 : Math.round(i * (production.timeline.length - 1) / (count - 1)))
      for (const shotIndex of selected) {
        const shot = production.timeline[shotIndex]
        const t = Math.min(duration - 1 / FPS, shot.start + Math.min(0.8, Math.max(0.2, (shot.end - shot.start) / 2)))
        win.OP.draw(t)
        const frame = document.createElement('canvas'); frame.width = W; frame.height = H
        const ctx = frame.getContext('2d')!
        ctx.drawImage(win.document.getElementById('cv'), 0, 0, W, H)
        applyLook(ctx, look)
        frames.push(frame)
        shotNumbers.push(shotIndex + 1)
        await new Promise(resolve => requestAnimationFrame(() => resolve(null)))
      }
      setPixelAudit(auditContactSheet(frames, shotNumbers))
    } catch (e) { setNote(`ตรวจภาพไม่สำเร็จ: ${e instanceof Error ? e.message : String(e)}`) }
    finally { s.current.t = previous; render(true); setAuditing(false) }
  }

  const runMuseVisionReview = async () => {
    if (!pixelAudit || id === 'draft') return
    setMuseReviewing(true); setMuseReview(null)
    try {
      const result = await call<{ ok: boolean; review: { score: number; issues: string[]; notes: string[]; fixes: { assetId: string; problem: string; instruction: string; priority: string }[] }; patchedAssets: string[]; repairRejected: string[]; repairSkipped: boolean; saved: boolean; production: Production; privacy: string }>('/api/visual-review', 'POST', { projectId: id, image: pixelAudit.contactSheet, signature: visualReviewSignature(production) })
      setMuseReview(result)
      if (result.saved && result.production) onProductionUpdated?.(result.production)
    } catch (e) { setNote(`Muse Vision Review ไม่สำเร็จ: ${e instanceof Error ? e.message : String(e)}`) }
    finally { setMuseReviewing(false) }
  }

  const downloadIntegrityReport = () => {
    const payload = { ...productionAudit, visualPixelAudit: pixelAudit ? { ...pixelAudit, contactSheet: '[contact sheet omitted from JSON; download image separately]' } : null }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = `noar-integrity-${id}.json`; a.click()
    URL.revokeObjectURL(url)
  }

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
      <section className="space-y-2 rounded-xl border border-ink-700/10 bg-white/70 p-3 text-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2"><ShieldCheck size={15}/><strong>Production Integrity</strong><span className={cn('rounded-full px-2 py-0.5 font-semibold', productionAudit.status === 'PASS' ? 'bg-emerald-100 text-emerald-800' : productionAudit.status === 'BLOCKED' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800')}>{productionAudit.status} · {productionAudit.score}/100</span></div>
          <Button size="sm" variant="ghost" icon={FileJson} onClick={downloadIntegrityReport}>JSON</Button>
        </div>
        <div className="grid grid-cols-4 gap-2 text-center">
          <div><strong className="block text-sm">{productionAudit.metrics.shots}</strong><span className="text-ink-400">Shots</span></div>
          <div><strong className="block text-sm">{productionAudit.metrics.assets}</strong><span className="text-ink-400">SVG assets</span></div>
          <div><strong className="block text-sm">{productionAudit.metrics.vectorCoverage}%</strong><span className="text-ink-400">Coverage</span></div>
          <div><strong className="block text-sm">{characterDna.length}</strong><span className="text-ink-400">DNA Groups</span></div>
        </div>
        <div className="flex items-center justify-between text-[11px] text-ink-500"><span>Issues: {productionAudit.counts.critical} critical · {productionAudit.counts.warning} warning · {productionAudit.counts.info} info</span><span>Character DNA: source fingerprint</span></div>
        {productionAudit.issues.length > 0 && <ul className="max-h-36 list-disc space-y-1 overflow-y-auto pl-5 text-amber-800">{productionAudit.issues.slice(0, 12).map((x, i) => <li key={`${x.code}-${i}`}>{x.message} — {x.recommendation}</li>)}</ul>}
        <p className="text-ink-400">การตรวจโครงสร้างและความสมบูรณ์ของโปรเจกต์แบบ deterministic ไม่ใช่การรับรองคุณภาพเชิงศิลปะ</p>
      </section>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" icon={ScanEye}  disabled={state !== 'ready' || auditing} onClick={runPixelAudit}>
          {auditing ? 'กำลังตรวจภาพจริง…' : 'ตรวจภาพจริงทุกฉาก'}
        </Button>
        {pixelAudit && <span className="text-xs text-ink-400">Pixel QA: {pixelAudit.score}/100 · {pixelAudit.issues.length} ข้อสังเกต</span>}
        <Button size="sm" variant="primary" icon={ScanEye} disabled={!pixelAudit || id === 'draft' || museReviewing} onClick={runMuseVisionReview}>
          {museReviewing ? 'Muse กำลังดูภาพจริง…' : 'Muse AI ตรวจภาพ + ซ่อม SVG'}
        </Button>
      </div>
      <p className="text-[11px] text-ink-400">Muse Vision ต้องมีโปรเจกต์ที่บันทึกบนเซิร์ฟเวอร์ และตั้ง Secret MUSE_API_KEY ใน Cloudflare ก่อนใช้งาน</p>
      {museReview && <section className="space-y-2 rounded-xl border border-ink-700/10 bg-white/70 p-3 text-xs">
        <strong>Muse Ember 1.1 · Raster Review · {museReview.review.score}/100</strong>
        {museReview.review.issues.length > 0 && <ul className="list-disc space-y-1 pl-5 text-amber-800">{museReview.review.issues.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul>}
        {museReview.patchedAssets.length > 0 ? <p className="text-emerald-700">ซ่อม SVG แล้ว {museReview.patchedAssets.join(', ')} · บันทึกลงโปรเจกต์แล้ว</p> : <p className="text-ink-400">ไม่มี SVG ที่ผ่านเงื่อนไขการซ่อม หรือ Muse ให้ข้อเสนอแนะโดยไม่ต้องแก้ asset</p>}
        {museReview.repairSkipped && <p className="text-amber-700">Muse พบจุดที่ควรแก้ แต่ไม่มี AI binding หรือ asset ไม่อยู่ในขอบเขตที่ปลอดภัยสำหรับซ่อมอัตโนมัติ</p>}
        {museReview.repairRejected.length > 0 && <p className="text-amber-700">Patch ที่ไม่ผ่าน: {museReview.repairRejected.join(' · ')}</p>}
        <p className="text-ink-400">{museReview.privacy}</p>
      </section>}
      {pixelAudit && <section className="space-y-2 rounded-xl border border-ink-700/10 bg-white/70 p-3 text-xs">
        <div className="flex items-center justify-between"><strong>Visual Contact Sheet</strong><a className="inline-flex items-center gap-1 underline" href={pixelAudit.contactSheet} download={`noar-visual-audit-${id}.jpg`}><Download size={13}/> บันทึกภาพ</a></div>
        <img src={pixelAudit.contactSheet} alt="Contact sheet of rendered scenes" className="w-full rounded-lg" />
        {pixelAudit.issues.length ? <ul className="list-disc space-y-1 pl-5 text-amber-800">{pixelAudit.issues.slice(0, 12).map((x, i) => <li key={i}>{x}</li>)}</ul> : <p className="text-emerald-700">ไม่พบความผิดปกติพื้นฐานจากการวิเคราะห์พิกเซล</p>}
        <p className="text-ink-400">การตรวจนี้เป็น Pixel QA แบบ deterministic ไม่ใช่การตัดสินความสวยเชิงศิลปะโดย AI</p>
      </section>}
      <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1 pt-1" role="group" aria-label="สไตล์ภาพ">
        {LOOKS.map((l) => (
          <button key={l.id} aria-pressed={look === l.id} onClick={() => { setLook(l.id, production.meta.topic); setPicked(l.id); render(true, l.id) }}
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
