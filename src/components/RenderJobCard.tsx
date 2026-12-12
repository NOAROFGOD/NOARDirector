import { authHeaders } from '../api'
import { useEffect, useState } from 'react'
import { Download, Pause, Play, Share2, Trash2, X, RotateCcw, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { Badge, Button, Progress } from './ui'
import Waveform from './Waveform'
import { renderService } from '../render/service'
import { canShareFile, downloadBlob, shareBlob } from '../render/save'
import type { JobMeta, Stats } from '../render/types'

export const clockText = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const STATUS: Record<JobMeta['status'], { label: string; tone: 'gold' | 'green' | 'red' | 'gray' | 'iris' }> = {
  running: { label: 'กำลังเรนเดอร์', tone: 'gold' }, paused: { label: 'หยุดชั่วคราว', tone: 'iris' }, interrupted: { label: 'ค้างอยู่', tone: 'iris' },
  done: { label: 'เสร็จแล้ว', tone: 'green' }, failed: { label: 'ล้มเหลว', tone: 'red' }, cancelled: { label: 'ยกเลิก', tone: 'gray' },
}
const PHASE: Record<JobMeta['phase'], string> = { prepare: 'เตรียมงาน', audio: 'เสียง', video: 'ภาพ', mux: 'รวมไฟล์', done: 'เสร็จ' }

export default function RenderJobCard({ job, stats, active, onChanged }: { job: JobMeta; stats?: Stats | null; active?: boolean; onChanged?: () => void }) {
  const [blob, setBlob] = useState<Blob | null>(null)
  const [msg, setMsg] = useState('')
  const st = STATUS[job.status]
  const pct = Math.round(job.progress * 100)
  const resumable = job.mode === 'webcodecs' && (job.status === 'interrupted' || job.status === 'failed') && job.audioDone

  useEffect(() => {
    let alive = true
    if (job.status === 'done') renderService.fileOf(job).then((b) => alive && setBlob(b ?? null)).catch(() => {})
    return () => { alive = false }
  }, [job.id, job.status])

  const run = async (fn: () => Promise<unknown> | unknown) => {
    setMsg('')
    try { await fn() } catch (e) { setMsg(e instanceof Error ? e.message : 'ทำรายการไม่สำเร็จ') }
    onChanged?.()
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="truncate font-medium text-ink-100">{job.title}</span>
        <Badge tone={st.tone}>{st.label}</Badge>
        <Badge>{job.mode === 'webcodecs' ? `720×1280 · ${job.fps ?? 24} FPS · MP4` : 'โหมดสำรอง (บันทึกสด)'}</Badge>
      </div>

      {job.status !== 'done' && (
        <>
          <div className="flex items-center gap-3">
            <div className="flex-1"><Progress value={pct} tone={job.status === 'failed' ? 'red' : 'gold'} /></div>
            <span className="w-10 text-right text-xs tabular-nums text-ink-300">{pct}%</span>
          </div>
          <div className="text-xs text-ink-400">
            {PHASE[job.phase]}{stats ? ` · ${stats.phaseLabel}` : ''}
            {stats && stats.fps > 0 ? ` · ${stats.fps.toFixed(1)} เฟรม/วินาที` : ''}
            {stats?.etaSec != null ? ` · เหลือราว ${clockText(stats.etaSec)}` : ''}
          </div>
        </>
      )}

      {job.status === 'done' && blob?.type === 'video/mp4' && (
        <button className="text-xs text-gold-300 underline" onClick={async (e) => {
          const b = e.currentTarget
          b.textContent = 'กำลังอัปโหลด…'
          const r = await fetch(`/api/movies/${job.id}`, { method: 'PUT', headers: authHeaders(), body: blob }).catch(() => null)
          b.textContent = r?.ok ? 'สำรองขึ้น R2 แล้ว' : 'อัปโหลดไม่สำเร็จ กดเพื่อลองใหม่'
        }}>สำรองขึ้น R2</button>
      )}
      {job.status === 'done' && (
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm text-emerald-700">
            <CheckCircle2 size={16} /> เสร็จแล้ว · {clockText(job.totalFrames / (job.fps ?? 24))} · {job.size ? `${(job.size / 1048576).toFixed(1)} MB` : ''}
          </div>
          {job.report && (
            <div className="text-xs text-ink-400">
              {job.report.measured
                ? <>ตรวจซิงก์จากไฟล์: ภาพ {job.report.videoSec.toFixed(2)} วิ · เสียงเหลื่อม {job.report.driftMs.toFixed(0)} มิลลิวินาที{job.report.ok ? ' (ผ่าน)' : ' (ไม่ผ่าน)'}</>
                : <>โหมดสำรอง: ภาพวาดตามนาฬิกาเสียงโดยตรง (ไม่ได้วัดจากไฟล์)</>}
            </div>
          )}
          {blob && <Waveform blob={blob} />}
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" size="sm" icon={Download} disabled={!blob} onClick={() => blob && downloadBlob(blob, job.fileName)}>ดาวน์โหลด</Button>
            {blob && canShareFile(blob, job.fileName) && (
              <Button size="sm" icon={Share2} onClick={() => run(async () => { if (!(await shareBlob(blob, job.fileName))) throw new Error('แชร์ไม่ได้ ใช้ปุ่มดาวน์โหลดแทน') })}>บันทึก/แชร์</Button>
            )}
            {!blob && <span className="self-center text-xs text-ink-400">ไฟล์ไม่อยู่ในเครื่องแล้ว (เรนเดอร์ใหม่ได้)</span>}
          </div>
        </div>
      )}

      {job.error && (
        <p role="alert" className="flex items-start gap-2 text-xs text-red-700"><AlertTriangle size={14} className="mt-0.5 shrink-0" />{job.error}</p>
      )}
      {job.note && <p role="status" className="text-xs text-gold-300">{job.note}</p>}
      {job.report?.warnings.length ? <ul className="list-inside list-disc text-xs text-gold-300">{job.report.warnings.map((w) => <li key={w}>{w}</li>)}</ul> : null}
      {msg && <p role="alert" className="text-xs text-red-700">{msg}</p>}

      <div className="flex flex-wrap gap-2">
        {active && job.status === 'running' && <Button size="sm" icon={Pause} onClick={() => renderService.pause()}>หยุดชั่วคราว</Button>}
        {active && job.status === 'paused' && <Button size="sm" variant="primary" icon={Play} onClick={() => renderService.resume()}>ทำต่อ</Button>}
        {active && (job.status === 'running' || job.status === 'paused') && <Button size="sm" variant="danger" icon={X} onClick={() => renderService.cancel()}>ยกเลิก</Button>}
        {!active && resumable && <Button size="sm" variant="primary" icon={RotateCcw} onClick={() => run(() => renderService.resumeJob(job.id))}>ทำต่อจากเดิม ({pct}%)</Button>}
        {!active && !resumable && job.status !== 'done' && job.status !== 'cancelled' && (
          <span className="self-center text-xs text-ink-400">{job.mode === 'realtime' ? 'โหมดบันทึกสดทำต่อไม่ได้' : 'ต้องเริ่มใหม่จากสตูดิโอ'}</span>
        )}
        {!active && <Button size="sm" variant="ghost" icon={Trash2} onClick={() => run(() => renderService.remove(job.id))}>ลบ</Button>}
        {active && (job.status === 'done' || job.status === 'failed') && <Button size="sm" variant="ghost" onClick={() => renderService.dismiss()}>ปิด</Button>}
      </div>
    </div>
  )
}
