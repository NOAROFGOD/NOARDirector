import { useCallback, useEffect, useState } from 'react'
import { History, RotateCcw, RefreshCw, Save } from 'lucide-react'
import { Button, Panel } from './ui'
import { createProjectVersionSnapshot, listProjectVersions, restoreProjectVersion, type ProjectVersion } from '../api'

const dateLabel = (value: string) => {
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? value : d.toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })
}

export default function ProjectVersions({ projectId }: { projectId: string }) {
  const [versions, setVersions] = useState<ProjectVersion[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const refresh = useCallback(async () => {
    setLoading(true)
    try { const r = await listProjectVersions(projectId); setVersions(r.versions ?? []); setError('') }
    catch (e) { setError(e instanceof Error ? e.message : 'โหลดประวัติเวอร์ชันไม่สำเร็จ') }
    finally { setLoading(false) }
  }, [projectId])
  useEffect(() => { void refresh() }, [refresh])

  const snapshotNow = async () => {
    setBusy(true); setError('')
    try { await createProjectVersionSnapshot(projectId); await refresh() }
    catch (e) { setError(e instanceof Error ? e.message : 'สำรองเวอร์ชันไม่สำเร็จ') }
    finally { setBusy(false) }
  }

  const restore = async (v: ProjectVersion) => {
    if (!window.confirm(`กู้คืนโปรเจกต์เป็นเวอร์ชัน ${dateLabel(v.created_at)}?\nระบบจะสำรองเวอร์ชันปัจจุบันไว้ก่อน`)) return
    setBusy(true); setError('')
    try {
      await restoreProjectVersion(projectId, v.id)
      window.location.reload()
    } catch (e) { setError(e instanceof Error ? e.message : 'กู้คืนไม่สำเร็จ'); setBusy(false) }
  }

  return (
    <Panel title="ประวัติเวอร์ชัน" hint="สำรองอัตโนมัติก่อนบันทึกและก่อนซ่อมภาพ · เก็บล่าสุด 30 เวอร์ชัน">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[13px] text-ink-400">ใช้กู้คืนเมื่อแก้บทหรือ SVG แล้วต้องการย้อนกลับ</p>
          <div className="flex gap-2">
            <Button size="sm" icon={Save} disabled={loading || busy} onClick={() => void snapshotNow()}>สำรองตอนนี้</Button>
            <Button size="sm" icon={RefreshCw} disabled={loading || busy} onClick={() => void refresh()}>รีเฟรช</Button>
          </div>
        </div>
        {error && <p role="alert" className="rounded-xl bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
        {loading ? <p className="text-sm text-ink-400">กำลังโหลดประวัติ…</p> : versions.length === 0 ? (
          <p className="rounded-xl bg-white/5 p-4 text-sm text-ink-400">ยังไม่มีเวอร์ชันสำรอง ระบบจะสร้างเมื่อมีการบันทึกครั้งถัดไป</p>
        ) : versions.map((v) => (
          <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/5 p-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm text-ink-100"><History size={14} />{dateLabel(v.created_at)}</div>
              <p className="mt-1 truncate text-xs text-ink-400">{v.reason} · {v.title}</p>
            </div>
            <Button size="sm" icon={RotateCcw} disabled={busy} onClick={() => void restore(v)}>กู้คืน</Button>
          </div>
        ))}
      </div>
    </Panel>
  )
}
