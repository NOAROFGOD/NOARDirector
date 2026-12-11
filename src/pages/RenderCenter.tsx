import { useEffect, useState } from 'react'
import { Film } from 'lucide-react'
import { Button, Card, PageHeader } from '../components/ui'
import RenderJobCard from '../components/RenderJobCard'
import { renderService, useRenderState } from '../render/service'
import { useNavigate } from 'react-router-dom'
import type { JobMeta } from '../render/types'

// Phase 5: งานเรนเดอร์จริง (เรนเดอร์ในเบราว์เซอร์ เก็บไฟล์ชั่วคราวใน IndexedDB) แทนตัวจำลองความคืบหน้าเดิม
export default function RenderCenter() {
  const nav = useNavigate()
  const rs = useRenderState()
  const [jobs, setJobs] = useState<JobMeta[]>([])
  const refresh = () => renderService.list().then(setJobs).catch(() => {})
  useEffect(() => { refresh() }, [rs.job?.id, rs.job?.status])

  const activeId = rs.job?.id
  const others = jobs.filter((j) => j.id !== activeId)
  const count = (s: JobMeta['status'][]) => jobs.filter((j) => s.includes(j.status)).length

  return (
    <>
      <PageHeader
        title="Render Center"
        subtitle="เรนเดอร์วิดีโอ MP4 (9:16 · 720×1280 · 24/30/40/60 FPS) ในเบราว์เซอร์ ไฟล์ชั่วคราวเก็บในเครื่องและลบเองเมื่อเสร็จ"
        actions={<Button variant="primary" icon={Film} onClick={() => nav('/studio')}>ไปที่ Movie Studio เพื่อเรนเดอร์</Button>}
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        {([['กำลังทำ', ['running', 'paused']], ['ค้างอยู่', ['interrupted']], ['เสร็จแล้ว', ['done']], ['ล้มเหลว', ['failed']]] as const).map(([label, s]) => (
          <Card key={label} className="p-5">
            <div className="text-xs text-ink-300">{label}</div>
            <div className="mt-2 font-display text-3xl font-semibold text-white">{count([...s])}</div>
          </Card>
        ))}
      </div>

      {!rs.persistent && (
        <p role="status" className="mb-4 text-xs text-gold-300">เบราว์เซอร์นี้เก็บไฟล์ชั่วคราวถาวรไม่ได้ งานจะหายถ้ารีเฟรชหรือปิดแท็บ</p>
      )}

      <div className="space-y-3">
        {rs.job && (
          <Card className="p-5"><RenderJobCard job={rs.job} stats={rs.stats} active={renderService.busy || rs.job.status === 'done' || rs.job.status === 'failed'} onChanged={refresh} /></Card>
        )}
        {others.map((j) => (
          <Card key={j.id} className="p-5"><RenderJobCard job={j} onChanged={refresh} /></Card>
        ))}
        {!rs.job && others.length === 0 && <Card className="p-10 text-center text-sm text-ink-400">ยังไม่มีงานเรนเดอร์ — เปิด Movie Studio แล้วกด "เรนเดอร์วิดีโอ"</Card>}
      </div>
    </>
  )
}
