import { useEffect, useState } from 'react'
import { Cloud, Download } from 'lucide-react'
import { authHeaders, call } from '../api'
import { Button, EmptyState, Panel } from './ui'

type Clip = { id: string; size: number }

export default function MyCloudClips() {
  const [rows, setRows] = useState<Clip[] | null>(null)
  const [msg, setMsg] = useState('')
  useEffect(() => {
    call<{ movies: Clip[] }>('/api/movies').then((r) => setRows(r.movies)).catch((e) => setMsg(e.message))
  }, [])
  const download = async (id: string) => {
    const r = await fetch(`/api/movies/${id}`, { headers: authHeaders() }).catch(() => null)
    if (!r?.ok) return setMsg('ดาวน์โหลดไม่สำเร็จ')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(await r.blob())
    a.download = `${id}.mp4`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
  }
  return (
    <Panel title="คลิปที่สำรองบนคลาวด์" hint={rows?.length ? `${rows.length} คลิป` : undefined}>
      {msg && <p role="status" className="mb-3 text-sm text-ink-300">{msg}</p>}
      {!msg && !rows && <p role="status" className="text-sm text-ink-300">กำลังโหลด…</p>}
      {rows && !rows.length && !msg && <EmptyState icon={Cloud} title="ยังไม่มีคลิป" hint="คลิปที่เรนเดอร์เสร็จและสำรองไว้จะแสดงที่นี่" />}
      <ul className="space-y-2">
        {rows?.map((m) => (
          <li key={m.id} className="flex items-center justify-between gap-3 rounded-xl border border-ink-700 p-3 text-sm">
            <span className="min-w-0 truncate text-ink-100">{m.id}.mp4 <span className="text-ink-400">{(m.size / 1e6).toFixed(1)} MB</span></span>
            <Button size="sm" icon={Download} onClick={() => download(m.id)}>โหลด</Button>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
