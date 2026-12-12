import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, FolderOpen, RefreshCw, Save, Trash2 } from 'lucide-react'
import { deleteProject, listProjects, loadProject, saveDraft, toDraft, type ProjectRow } from '../api'
import { useDraft } from '../store'
import { Button, EmptyState, Panel } from './ui'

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
    <div className="mb-6 flex flex-wrap items-center gap-2 rounded-xl border border-ink-700 bg-white px-3 py-2 shadow-card">
      <Button size="sm" variant="primary" icon={Save} disabled={busy} onClick={save}>{busy ? 'กำลังบันทึก…' : 'บันทึกโปรเจกต์'}</Button>
      <Button size="sm" icon={Download} onClick={download} title="ดาวน์โหลด Production JSON (ฉบับที่บันทึกล่าสุด)">Production JSON</Button>
      <span role="status" className="min-w-0 flex-1 truncate px-1 text-xs text-ink-300">{status}</span>
    </div>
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
    <Panel title="โปรเจกต์ที่บันทึกไว้" hint={rows.length ? `${rows.length} โปรเจกต์` : undefined}
      action={<Button size="sm" variant="ghost" icon={RefreshCw} onClick={refresh}>รีเฟรช</Button>}>
      {status && <p role="status" className="mb-3 text-sm text-ink-300">{status}</p>}
      {!rows.length && !status && (
        <EmptyState icon={FolderOpen} title="ยังไม่มีโปรเจกต์ที่บันทึกไว้" hint="สร้างหนังแล้วกดบันทึก โปรเจกต์จะมาอยู่ที่นี่" />
      )}
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center gap-2">
            <button
              className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-ink-700 p-3 text-left transition hover:border-gold-400 hover:bg-ink-850"
              onClick={() => run(async () => {
                const p = await loadProject(r.id)
                setDraft(toDraft(p.id, p.production))
                nav('/story')
              })}
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-gold-400/10 text-sm font-bold text-gold-500">{r.title.slice(0, 1) || '?'}</span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-ink-100">{r.title}</span>
                <span className="block text-xs text-ink-400">{r.shots} ช็อต · {new Date(r.updated).toLocaleString('th-TH')}</span>
              </span>
            </button>
            <Button variant="danger" icon={Trash2} aria-label="ลบโปรเจกต์"
              onClick={() => window.confirm(`ลบ "${r.title}" ?`) && run(async () => {
                await deleteProject(r.id)
                setRows((x) => x.filter((y) => y.id !== r.id))
              })} />
          </li>
        ))}
      </ul>
    </Panel>
  )
}
