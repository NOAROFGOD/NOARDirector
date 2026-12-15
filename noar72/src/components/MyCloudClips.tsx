import { useEffect, useState } from 'react'
import { Cloud, Download } from 'lucide-react'
import { authHeaders, call } from '../api'
import { Button, EmptyState, Group, Panel } from './ui'

type Clip = { id: string; size: number }

export default function MyCloudClips({ tone }: { tone?: 'gray' | 'white' }) {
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
    <Panel tone={tone} title="คลิปที่สำรองบนคลาวด์" hint={rows?.length ? `${rows.length} คลิป` : undefined}>
      {msg && <p role="status" className="mb-3 text-[14px] text-ink-400">{msg}</p>}
      {!msg && !rows && <p role="status" className="text-[15px] text-ink-400">กำลังโหลด…</p>}
      {rows && !rows.length && !msg && <EmptyState icon={Cloud} title="ยังไม่มีคลิป" hint="คลิปที่เรนเดอร์เสร็จและสำรองไว้จะแสดงที่นี่" />}
      {!!rows?.length && (
        <Group>
          {rows.map((m) => (
            <div key={m.id} className="flex items-center justify-between gap-3 px-5 py-3.5 text-[15px]">
              <span className="min-w-0 truncate text-ink-100">{m.id}.mp4 <span className="text-ink-400">{(m.size / 1e6).toFixed(1)} MB</span></span>
              <Button size="sm" icon={Download} onClick={() => download(m.id)}>โหลด</Button>
            </div>
          ))}
        </Group>
      )}
    </Panel>
  )
}
