import { useEffect, useState } from 'react'
import { call } from '../api'

type Slip = { id: string; t: string; name: string; sender: string | null; amount: number | null; paid_at: string | null; plan: string; ref: string | null; status: string; reason: string }

export default function AdminSlips() {
  const [rows, setRows] = useState<Slip[]>([])
  const [img, setImg] = useState<Record<string, string>>({})
  const [err, setErr] = useState('')
  const fail = (e: unknown) => setErr(e instanceof Error ? e.message : 'ผิดพลาด')
  const load = () => call<{ slips: Slip[] }>('/api/slip-admin').then((r) => setRows(r.slips)).catch(fail)
  useEffect(() => { load() }, [])
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-semibold text-ink-100">ตรวจสลิป</h1>
      {err && <p className="text-sm text-red-700">{err}</p>}
      {!rows.length && <p className="text-sm text-ink-400">ยังไม่มีรายการ</p>}
      {rows.map((s) => (
        <div key={s.id} className="space-y-1 rounded-xl border border-ink-700 bg-white p-3 text-sm text-ink-300">
          <p><b className="text-ink-100">{s.sender ?? 'อ่านชื่อไม่ได้'}</b> · {s.amount ?? '?'} ฿ · {s.plan} · {s.status === 'passed' ? 'ผ่าน' : 'ไม่ผ่าน'}</p>
          <p>ผู้ใช้ {s.name} · โอน {s.paid_at ?? '?'} · ส่ง {new Date(s.t).toLocaleString('th-TH')}</p>
          <p className="break-all">Ref {s.ref ?? '?'} {s.reason && `· ${s.reason}`}</p>
          {img[s.id] ? <img src={img[s.id]} alt="สลิป" className="w-full" />
            : <button onClick={() => call<{ image: string }>(`/api/slip-admin?id=${s.id}`).then((r) => setImg((o) => ({ ...o, [s.id]: r.image }))).catch(fail)} className="underline">ดูสลิป</button>}
        </div>
      ))}
    </div>
  )
}
