import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import { authHeaders, call } from '../api'
import { Button, Card } from './ui'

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
    <Card className="space-y-3 p-5">
      <h3 className="font-medium text-white">คลิปที่สำรองบนคลาวด์</h3>
      <p role="status" className="text-sm text-ink-300">{msg || (!rows ? 'กำลังโหลด…' : !rows.length ? 'ยังไม่มีคลิป' : '')}</p>
      {rows?.map((m) => (
        <div key={m.id} className="flex items-center justify-between gap-3 rounded-xl border border-ink-700 p-3 text-sm">
          <span className="min-w-0 truncate text-white">{m.id}.mp4 <span className="text-ink-400">{(m.size / 1e6).toFixed(1)} MB</span></span>
          <Button size="sm" icon={Download} onClick={() => download(m.id)}>โหลด</Button>
        </div>
      ))}
    </Card>
  )
}
