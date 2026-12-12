import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle2, Cpu, Film, Info, PauseCircle, XCircle, Zap } from 'lucide-react'
import { Button, EmptyState, PageHeader, Panel, StatStrip } from '../components/ui'
import RenderJobCard from '../components/RenderJobCard'
import { renderService, useRenderState } from '../render/service'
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
        eyebrow="ขั้นที่ 4 · เรนเดอร์"
        icon={Cpu}
        title="ศูนย์เรนเดอร์"
        subtitle="ติดตามและจัดการงานส่งออกวิดีโอ MP4 ทั้งหมดของคุณ"
        actions={<Button variant="primary" icon={Film} onClick={() => nav('/studio')}>ไปที่สตูดิโอ</Button>}
      />

      <StatStrip className="mb-6" items={[
        { label: 'กำลังทำ', value: count(['running', 'paused']), icon: Zap },
        { label: 'ค้างอยู่', value: count(['interrupted']), icon: PauseCircle },
        { label: 'เสร็จแล้ว', value: count(['done']), icon: CheckCircle2 },
        { label: 'ล้มเหลว', value: count(['failed']), icon: XCircle },
      ]} />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-3">
          {!rs.persistent && (
            <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">เบราว์เซอร์นี้เก็บไฟล์ชั่วคราวถาวรไม่ได้ งานจะหายถ้ารีเฟรชหรือปิดแท็บ</p>
          )}
          {rs.job && (
            <Panel title="งานปัจจุบัน"><RenderJobCard job={rs.job} stats={rs.stats} active={renderService.busy || rs.job.status === 'done' || rs.job.status === 'failed'} onChanged={refresh} /></Panel>
          )}
          {others.length > 0 && (
            <Panel title="งานอื่น" hint={`${others.length} งาน`} bodyClassName="divide-y divide-ink-700 p-0">
              {others.map((j) => (
                <div key={j.id} className="p-5"><RenderJobCard job={j} onChanged={refresh} /></div>
              ))}
            </Panel>
          )}
          {!rs.job && others.length === 0 && (
            <EmptyState icon={Cpu} title="ยังไม่มีงานเรนเดอร์" hint='เปิดสตูดิโอ แล้วไปแท็บ "ส่งออก" เพื่อเริ่มเรนเดอร์วิดีโอ'
              action={<Button variant="primary" icon={Film} onClick={() => nav('/studio')}>ไปที่สตูดิโอ</Button>} />
          )}
        </div>

        <aside className="xl:sticky xl:top-20">
          <Panel title="ข้อมูลการเรนเดอร์">
            <ul className="space-y-3 text-sm">
              {[
                ['รูปแบบ', 'MP4 แนวตั้ง 9:16'],
                ['ความละเอียด', '720×1280'],
                ['เฟรมเรต', '24 / 30 / 40 / 60 FPS'],
                ['ที่ประมวลผล', 'ในเบราว์เซอร์ของคุณ'],
              ].map(([k, v]) => (
                <li key={k} className="flex justify-between gap-3"><span className="text-ink-400">{k}</span><span className="text-right font-medium text-ink-100">{v}</span></li>
              ))}
            </ul>
            <p className="mt-4 flex gap-2 rounded-lg bg-ink-850 p-3 text-xs leading-relaxed text-ink-400"><Info size={14} className="mt-0.5 shrink-0" />ไฟล์ชั่วคราวเก็บในเครื่องและลบเองเมื่อเสร็จ</p>
          </Panel>
        </aside>
      </div>
    </>
  )
}
