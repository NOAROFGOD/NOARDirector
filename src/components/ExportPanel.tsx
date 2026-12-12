import { useEffect, useMemo, useState } from 'react'
import { Clapperboard, Film, Loader2 } from 'lucide-react'
import type { Production } from '../../shared/director'
import type { useAudio } from '../audio/useAudio'
import { renderService, useRenderState } from '../render/service'
import { OUT, DEFAULT_FPS, FPS_OPTIONS, type Fps, type JobMeta } from '../render/types'
import type { Support } from '../render/renderer'
import RenderJobCard, { clockText } from './RenderJobCard'
import { Badge, Button, Card } from './ui'

type Audio = ReturnType<typeof useAudio>

/** ส่งออกวิดีโอ MP4 จาก Movie Studio — ใช้ภาพ/เสียงที่พรีวิวอยู่ ไม่เรียก AI สร้างอะไรเพิ่มระหว่างเรนเดอร์ */
export default function ExportPanel({ audio, title, projectId, base }: { audio: Audio; title: string; projectId: string; base: Production | null }) {
  const rs = useRenderState()
  const [sup, setSup] = useState<Support | null>(null)
  const [left, setLeft] = useState<JobMeta[]>([])
  const [err, setErr] = useState('')
  const [starting, setStarting] = useState(false)
  const [fps, setFps] = useState<Fps>(() => {
    try { const n = Number(localStorage.getItem('noar.fps')); return FPS_OPTIONS.find((f) => f === n) ?? DEFAULT_FPS } catch { return DEFAULT_FPS }
  })
  const pickFps = (f: Fps) => { setFps(f); try { localStorage.setItem('noar.fps', String(f)) } catch { /* ใช้เฉพาะรอบนี้ */ } }

  useEffect(() => { renderService.supportInfo().then(setSup).catch(() => {}) }, [])
  const refresh = () => renderService.list().then((l) => setLeft(l.filter((j) => j.projectId === projectId && (j.status === 'interrupted' || j.status === 'failed') && j.id !== rs.job?.id))).catch(() => {})
  useEffect(() => { refresh() }, [projectId, rs.job?.id, rs.job?.status])

  const pending = useMemo(() => audio.script.filter((l) => l.request && ['checking', 'cached', 'loading'].includes(audio.clips[l.index]?.state ?? '')).length, [audio.script, audio.clips])
  const silent = useMemo(() => audio.script.filter((l) => l.request && ['missing', 'error', 'generating'].includes(audio.clips[l.index]?.state ?? 'missing')).length, [audio.script, audio.clips])
  const production = audio.production ?? base
  const duration = production?.meta.duration ?? 0
  const busy = renderService.busy
  const mine = rs.job && (rs.job.projectId === projectId) ? rs.job : null

  const start = async () => {
    setErr('')
    if (!production) return
    setStarting(true)
    try {
      const snap = audio.snapshot()
      await renderService.start({ title, projectId, fps, production: snap.production ?? production, tracks: snap.tracks, mix: snap.mix, missingVoices: silent })
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'เริ่มเรนเดอร์ไม่ได้')
    } finally { setStarting(false) }
  }

  const how = !sup ? null : sup.webcodecs
    ? 'เรนเดอร์ในเครื่องด้วย WebCodecs เร็วกว่าเวลาจริงได้ ทำต่อได้ถ้ารีเฟรช'
    : sup.realtime
      ? `โหมดสำรอง: ${sup.why || 'ไม่รองรับ WebCodecs'} — จะบันทึกสดตามเวลาจริง (${clockText(duration)}) ห้ามสลับแอปหรือล็อกจอ${sup.realtimeMime?.includes('mp4') ? '' : ' และไฟล์จะเป็น WebM'}`
      : 'เครื่องนี้ส่งออกวิดีโอไม่ได้ ลองใช้ Chrome, Edge หรือ Safari รุ่นใหม่'

  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-medium text-ink-100"><Film size={16} className="text-gold-300" /> ส่งออกวิดีโอ MP4</h3>
        <div className="flex gap-1.5"><Badge tone="gold">9:16</Badge><Badge>{OUT.width}×{OUT.height}</Badge><Badge>{fps} FPS</Badge></div>
      </div>

      {how && <p className="text-xs text-ink-300">{how}</p>}

      {mine ? (
        <RenderJobCard job={mine} stats={rs.stats} active={renderService.busy} onChanged={refresh} />
      ) : (
        <>
          {(pending > 0 || silent > 0) && (
            <p role="status" className="text-xs text-gold-300">
              {pending > 0 ? `กำลังโหลดเสียงพากย์ ${pending} บรรทัด… รอสักครู่ก่อนเริ่ม` : `ยังไม่มีเสียงพากย์ ${silent} บรรทัด — ช่วงนั้นจะเงียบ (ระหว่างเรนเดอร์ไม่เรียก AI สร้างเสียงให้ สร้างในแผงเสียงก่อนได้)`}
            </p>
          )}
          <label className="flex items-center gap-2 text-xs text-ink-300">
            เฟรมเรต
            <select value={fps} onChange={(e) => pickFps(Number(e.target.value) as Fps)} className="rounded-lg border border-ink-700 bg-ink-900 px-2 py-1.5 text-ink-100">
              {FPS_OPTIONS.map((f) => <option key={f} value={f}>{f} FPS</option>)}
            </select>
            {fps > 30 && <span>เรนเดอร์นานขึ้นและไฟล์ใหญ่ขึ้น</span>}
          </label>
          <Button variant="primary" icon={starting ? Loader2 : Clapperboard} disabled={!production || busy || starting || pending > 0 || !sup || (!sup.webcodecs && !sup.realtime)} onClick={start}>
            {starting ? 'กำลังเริ่ม…' : `เรนเดอร์วิดีโอ (${clockText(duration)})`}
          </Button>
          {busy && <p className="text-xs text-ink-400">มีงานอื่นกำลังเรนเดอร์ ดูที่ศูนย์เรนเดอร์</p>}
        </>
      )}

      {err && <p role="alert" className="text-xs text-red-700">{err}</p>}

      {!mine && left.map((j) => (
        <div key={j.id} className="rounded-xl border border-ink-700 p-3">
          <RenderJobCard job={j} onChanged={refresh} />
        </div>
      ))}
    </Card>
  )
}
