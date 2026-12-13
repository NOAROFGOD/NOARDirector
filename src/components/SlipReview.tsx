import { useEffect, useState } from 'react'
import { call } from '../api'
import { Badge, Button, Panel } from './ui'

type Slip = { id: string; t: string; name: string; sender: string | null; amount: number | null; paid_at: string | null; plan: string; ref: string | null; status: string; reason: string }

/** ตรวจสลิป (ย้ายมาอยู่ใน Admin console) */
export default function SlipReview() {
  const [rows, setRows] = useState<Slip[]>([])
  const [img, setImg] = useState<Record<string, string>>({})
  const [err, setErr] = useState('')
  const [loaded, setLoaded] = useState(false)
  const fail = (e: unknown) => setErr(e instanceof Error ? e.message : 'ผิดพลาด')
  const load = () => call<{ slips: Slip[] }>('/api/slip-admin').then((r) => { setRows(r.slips); setLoaded(true) }).catch(fail)
  useEffect(() => { load() }, [])
  return (
    <div className="space-y-4">
      {err && <p role="alert" className="rounded-2xl bg-[#ff3b30]/10 px-4 py-3 text-[14px] text-[#d70015]">{err}</p>}
      {loaded && !rows.length && <Panel><p className="py-6 text-center text-[15px] text-ink-400">ยังไม่มีรายการสลิป</p></Panel>}
      {rows.map((s) => (
        <Panel key={s.id} bodyClassName="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="break-words text-[17px] font-semibold text-ink-100">{s.sender ?? 'อ่านชื่อไม่ได้'}</div>
              <div className="text-[14px] text-ink-400">{s.amount ?? '?'} ฿ · แพ็กเกจ {s.plan}</div>
            </div>
            <Badge tone={s.status === 'passed' ? 'green' : 'red'}>{s.status === 'passed' ? 'ผ่าน' : 'ไม่ผ่าน'}</Badge>
          </div>
          <dl className="mt-4 space-y-1 text-[13px] text-ink-400">
            <div>ผู้ใช้ <span className="text-ink-100">{s.name}</span> · โอน {s.paid_at ?? '?'} · ส่ง {new Date(s.t).toLocaleString('th-TH')}</div>
            <div className="break-all">Ref {s.ref ?? '?'}{s.reason && ` · ${s.reason}`}</div>
          </dl>
          <div className="mt-4">
            {img[s.id]
              ? <img src={img[s.id]} alt="สลิป" className="max-h-[480px] w-full rounded-2xl bg-white object-contain" />
              : <Button size="sm" onClick={() => call<{ image: string }>(`/api/slip-admin?id=${s.id}`).then((r) => setImg((o) => ({ ...o, [s.id]: r.image }))).catch(fail)}>ดูสลิป</Button>}
          </div>
        </Panel>
      ))}
    </div>
  )
}
