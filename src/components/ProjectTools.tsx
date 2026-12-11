import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, Save, Trash2 } from 'lucide-react'
import { deleteProject, listProjects, loadProject, saveDraft, toDraft, type ProjectRow } from '../api'
import { useDraft } from '../store'
import { Button, Card, Field } from './ui'

const msg = (e: unknown) => (e instanceof Error ? e.message : 'เกิดข้อผิดพลาด')

export function SaveBar() {
  const { draft, setDraft } = useDraft()
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  if (!draft.production) return null

  const save = async () => {
    if (!draft.projectId || !draft.production) {
      setStatus('ยังไม่มีโปรเจกต์บนเซิร์ฟเวอร์ กรุณาสร้างหนังให้เสร็จก่อนแล้วลองอีกครั้ง')
      return
    }
    setBusy(true)
    setStatus('กำลังบันทึกไปยังเซิร์ฟเวอร์…')
    try {
      const r = await saveDraft(draft)
      setDraft(toDraft(r.id, r.production))
      setStatus(['บันทึกโปรเจกต์เรียบร้อยแล้ว', ...r.warnings].join(' · '))
    } catch (e) {
      setStatus(`บันทึกไม่สำเร็จ: ${msg(e)}`)
    } finally {
      setBusy(false)
    }
  }
  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(draft.production, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'production.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Card className="mb-6 flex flex-wrap items-center gap-3 p-4">
      <Button variant="primary" icon={Save} disabled={busy} onClick={save}>{busy ? 'กำลังบันทึก…' : 'บันทึกโปรเจกต์'}</Button>
      <Button icon={Download} onClick={download}>ดาวน์โหลด Production JSON (ฉบับที่บันทึกล่าสุด)</Button>
      <span role="status" className="text-sm text-ink-300">{status}</span>
    </Card>
  )
}

export function SavedProjects() {
  const nav = useNavigate()
  const { setDraft } = useDraft()
  const [rows, setRows] = useState<ProjectRow[]>([])
  const [status, setStatus] = useState('')

  const run = async (fn: () => Promise<void>) => {
    setStatus('กำลังโหลด…')
    try {
      await fn()
      setStatus('')
    } catch (e) {
      setStatus(msg(e))
    }
  }
  const refresh = () => run(async () => setRows((await listProjects()).projects))
  useEffect(() => {
    refresh()
  }, [])

  return (
    <Card className="mb-8 space-y-3 p-5">
      <h3 className="font-medium text-white">โปรเจกต์ที่บันทึกไว้</h3>
      <div className="flex flex-wrap items-end gap-2">
        <Button onClick={refresh}>โหลดรายการ</Button>
      </div>
      <p role="status" className="text-sm text-ink-300">{status}</p>
      {rows.map((r) => (
        <div key={r.id} className="flex items-center gap-2">
          <button
            className="min-w-0 flex-1 rounded-xl border border-ink-700 p-3 text-left hover:border-ink-500"
            onClick={() => run(async () => {
              const p = await loadProject(r.id)
              setDraft(toDraft(p.id, p.production))
              nav('/story')
            })}
          >
            <div className="truncate text-white">{r.title}</div>
            <div className="text-xs text-ink-400">{r.shots} ช็อต · {new Date(r.updated).toLocaleString('th-TH')}</div>
          </button>
          <Button variant="danger" icon={Trash2} aria-label="ลบโปรเจกต์"
            onClick={() => window.confirm(`ลบ "${r.title}" ?`) && run(async () => {
              await deleteProject(r.id)
              setRows((x) => x.filter((y) => y.id !== r.id))
            })} />
        </div>
      ))}
    </Card>
  )
}
