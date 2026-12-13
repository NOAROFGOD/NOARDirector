import { useState } from 'react'
import { Download, Save } from 'lucide-react'
import { saveDraft, toDraft } from '../api'
import { useDraft } from '../store'
import { Button } from './ui'

const msg = (e: unknown) => (e instanceof Error ? e.message : 'เกิดข้อผิดพลาด')

/** แถบเครื่องมือบันทึกโปรเจกต์ ลอยใต้แถบย่อยแบบกระจกฝ้า */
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
    <div className="mb-8 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-full bg-ink-800 py-2 pl-2 pr-5">
      <Button size="sm" variant="primary" icon={Save} disabled={busy} onClick={save}>{busy ? 'กำลังบันทึก…' : 'บันทึกโปรเจกต์'}</Button>
      <Button size="sm" variant="ghost" icon={Download} onClick={download} title="ดาวน์โหลด Production JSON (ฉบับที่บันทึกล่าสุด)">Production JSON</Button>
      <span role="status" className="min-w-0 flex-1 truncate text-[13px] text-ink-400">{status}</span>
    </div>
  )
}
