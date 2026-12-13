import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Cpu, Info } from 'lucide-react'
import { Button, Container, EmptyState, Group, PageHeader, Panel, Row, StatStrip } from '../components/ui'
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
    <Container wide className="pb-20">
      <PageHeader
        title="ศูนย์เรนเดอร์"
        subtitle="ติดตามและจัดการงานส่งออกวิดีโอ MP4 ทั้งหมดของคุณ"
        actions={<Button variant="primary" onClick={() => nav('/studio')}>ไปที่สตูดิโอ</Button>}
      />

      <StatStrip className="mb-6" items={[
        { label: 'กำลังทำ', value: count(['running', 'paused']) },
        { label: 'ค้างอยู่', value: count(['interrupted']) },
        { label: 'เสร็จแล้ว', value: count(['done']) },
        { label: 'ล้มเหลว', value: count(['failed']) },
      ]} />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          {!rs.persistent && (
            <p role="status" className="rounded-2xl bg-[#ff9f0a]/15 px-5 py-3.5 text-[14px] text-[#8a4b00]">เบราว์เซอร์นี้เก็บไฟล์ชั่วคราวถาวรไม่ได้ งานจะหายถ้ารีเฟรชหรือปิดแท็บ</p>
          )}
          {rs.job && (
            <Panel title="งานปัจจุบัน"><RenderJobCard job={rs.job} stats={rs.stats} active={renderService.busy || rs.job.status === 'done' || rs.job.status === 'failed'} onChanged={refresh} /></Panel>
          )}
          {others.length > 0 && (
            <Panel title="งานอื่น" hint={`${others.length} งาน`} bodyClassName="p-4 sm:p-5">
              <div className="space-y-3">
                {others.map((j) => (
                  <div key={j.id} className="rounded-[18px] bg-white p-5"><RenderJobCard job={j} onChanged={refresh} /></div>
                ))}
              </div>
            </Panel>
          )}
          {!rs.job && others.length === 0 && (
            <EmptyState icon={Cpu} title="ยังไม่มีงานเรนเดอร์" hint='เปิดสตูดิโอ แล้วไปแท็บ "ส่งออก" เพื่อเริ่มเรนเดอร์วิดีโอ'
              action={<Button variant="primary" onClick={() => nav('/studio')}>ไปที่สตูดิโอ</Button>} />
          )}
        </div>

        <aside className="xl:sticky xl:top-[124px]">
          <Panel title="ข้อมูลการเรนเดอร์">
            <Group>
              {[
                ['รูปแบบ', 'MP4 แนวตั้ง 9:16'],
                ['ความละเอียด', '720×1280'],
                ['เฟรมเรต', '24 / 30 / 40 / 60 FPS'],
                ['ที่ประมวลผล', 'ในเบราว์เซอร์ของคุณ'],
              ].map(([k, v]) => <Row key={k} label={k}>{v}</Row>)}
            </Group>
            <p className="mt-4 flex gap-2 text-[13px] leading-relaxed text-ink-400"><Info size={15} className="mt-0.5 shrink-0" />ไฟล์ชั่วคราวเก็บในเครื่องและลบเองเมื่อเสร็จ</p>
          </Panel>
        </aside>
      </div>
    </Container>
  )
}
