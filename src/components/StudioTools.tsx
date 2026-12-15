import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft, ArrowRight, Camera, ClipboardCopy, Copy, FileDown, Keyboard, Plus, Redo2, Replace, Shuffle, Trash2, Undo2, Upload,
} from 'lucide-react'
import { useDraft } from '../store'
import { useToast } from '../lib/toast'
import { copyText, safeName, saveText } from '../lib/prefs'
import {
  applyToAll, countMatches, findReplace, fmtTime, makeBackup, parseBackup, runtimeWarning, scriptStats, toScriptText, toSrt, varyCameras,
} from '../lib/script'
import { Button, Field, Panel, StatStrip } from './ui'
import type { Shot } from '../types'

const VIEW_LABEL: Record<Shot['view'], string> = { wide: 'กว้าง', mid: 'กลาง', close: 'ใกล้', face: 'ใบหน้า' }
const CAM_LABEL: Record<Shot['cam'], string> = { still: 'นิ่ง', push: 'ดันกล้องเข้า', pull: 'ดึงกล้องออก', left: 'แพนซ้าย', right: 'แพนขวา', up: 'แพนขึ้น', down: 'แพนลง', shake: 'สั่นกระแทก', drift: 'ลอยช้าๆ' }

const editable = (t: EventTarget | null) => {
  const el = t as HTMLElement | null
  return !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))
}

/** คีย์ลัดของสตูดิโอ: ←/→ เปลี่ยนช็อต, Alt+D ทำสำเนา, Alt+N แทรกช็อต, Alt+←/→ ย้ายช็อต */
export function useStudioKeys(idx: number, setIdx: (i: number) => void, actions: { duplicate: () => void; insert: () => void; move: (d: number) => void }) {
  const { draft } = useDraft()
  const last = draft.shots.length - 1
  const ref = useRef({ idx, last, actions })
  ref.current = { idx, last, actions }
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (editable(e.target) || e.ctrlKey || e.metaKey) return
      const { idx: i, last: n, actions: a } = ref.current
      if (e.altKey && e.key.toLowerCase() === 'd') { e.preventDefault(); a.duplicate() }
      else if (e.altKey && e.key.toLowerCase() === 'n') { e.preventDefault(); a.insert() }
      else if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); a.move(-1) }
      else if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); a.move(1) }
      else if (!e.altKey && e.key === 'ArrowLeft') setIdx(Math.max(0, i - 1))
      else if (!e.altKey && e.key === 'ArrowRight') setIdx(Math.min(n, i + 1))
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [setIdx])
}

/** เครื่องมือจัดบทและช็อตของสตูดิโอ: เลิกทำ/ทำซ้ำ, จัดช็อต, ค้นหา-แทนที่, ใช้กับทุกช็อต, ส่งออกบท/SRT, สำรอง-กู้คืน */
export function StudioToolbar({ idx, setIdx }: { idx: number; setIdx: (i: number) => void }) {
  const { draft, undo, redo, canUndo, canRedo, duplicateShot, insertShotAfter, moveShot, removeShot } = useDraft()
  const toast = useToast()
  const total = draft.shots.length
  const shot = draft.shots[idx]

  const duplicate = () => { if (!shot) return; const id = duplicateShot(shot.id); if (id) { setIdx(idx + 1); toast('ทำสำเนาช็อตแล้ว') } }
  const insert = () => { if (!shot) return; const id = insertShotAfter(shot.id); if (id) { setIdx(idx + 1); toast('แทรกช็อตใหม่แล้ว') } }
  const move = (d: number) => {
    const to = idx + d
    if (!shot || to < 0 || to >= total) return
    moveShot(shot.id, to)
    setIdx(to)
  }
  const remove = () => {
    if (!shot || total <= 1) return
    if (!window.confirm(`ลบช็อต ${idx + 1} ?`)) return
    removeShot(shot.id)
    setIdx(Math.max(0, Math.min(idx, total - 2)))
    toast('ลบช็อตแล้ว', 'info', { label: 'เลิกทำ', run: undo })
  }

  useStudioKeys(idx, setIdx, { duplicate, insert, move })

  const tools: { label: string; icon: typeof Undo2; run: () => void; off?: boolean; danger?: boolean }[] = [
    { label: 'เลิกทำ', icon: Undo2, run: undo, off: !canUndo },
    { label: 'ทำซ้ำ', icon: Redo2, run: redo, off: !canRedo },
    { label: 'ทำสำเนาช็อต', icon: Copy, run: duplicate },
    { label: 'แทรกช็อตถัดไป', icon: Plus, run: insert },
    { label: 'ย้ายไปก่อนหน้า', icon: ArrowLeft, run: () => move(-1), off: idx <= 0 },
    { label: 'ย้ายไปถัดไป', icon: ArrowRight, run: () => move(1), off: idx >= total - 1 },
    { label: 'ลบช็อตนี้', icon: Trash2, run: remove, off: total <= 1, danger: true },
  ]

  return (
    <div role="toolbar" aria-label="เครื่องมือจัดช็อต" className="mb-6 flex flex-wrap items-center gap-1.5 rounded-full bg-ink-800 p-1.5">
      {tools.map((t) => (
        <button key={t.label} type="button" title={t.label} aria-label={t.label} disabled={t.off} onClick={t.run}
          className={`grid h-9 w-9 place-items-center rounded-full transition disabled:opacity-30 ${t.danger ? 'text-[#d70015] hover:bg-[#d70015]/10' : 'text-ink-200 hover:bg-ink-700'}`}>
          <t.icon size={17} />
        </button>
      ))}
      <span className="mx-1 hidden h-5 w-px bg-ink-600 sm:block" />
      <span className="flex items-center gap-1.5 px-2 text-[12px] text-ink-400"><Keyboard size={14} />กด <kbd className="rounded bg-white px-1.5 py-0.5">?</kbd> ดูคีย์ลัด</span>
    </div>
  )
}

/** สรุปความยาว/จำนวนตัวอักษร พร้อมคำเตือน */
export function StudioStats() {
  const { draft } = useDraft()
  const st = useMemo(() => scriptStats(draft.shots, draft.duration), [draft.shots, draft.duration])
  const warn = runtimeWarning(st.seconds)
  return (
    <div className="mb-6 space-y-3">
      <StatStrip items={[
        { label: 'ช็อตทั้งหมด', value: st.shots },
        { label: 'ความยาวรวม', value: Math.round(st.seconds), hint: fmtTime(st.seconds) },
        { label: 'ตัวอักษรบท', value: st.chars.toLocaleString() },
        { label: 'ช็อตที่ยาวสุด', value: st.longest >= 0 ? st.longest + 1 : '-', hint: st.shots ? `เฉลี่ย ${st.avg.toFixed(1)} วิ/ช็อต` : undefined },
      ]} />
      {warn && <p role="status" className="rounded-2xl bg-[#ff9f0a]/15 px-4 py-3 text-[14px] text-[#8a4b00]">{warn}</p>}
      {st.empty > 0 && <p role="status" className="rounded-2xl bg-[#ff9f0a]/15 px-4 py-3 text-[14px] text-[#8a4b00]">มี {st.empty} ช็อตที่ยังไม่มีคำบรรยาย (ตอนบันทึกจะแทนด้วย “…”)</p>}
    </div>
  )
}

/** ตัวนับตัวอักษรและเวลาอ่านของช็อตที่เลือก */
export function ShotCounter({ say, sec }: { say: string; sec: number }) {
  const n = say.replace(/[\s|]/g, '').length
  return <p className="text-[12px] text-ink-400">{n} ตัวอักษร · ตั้งไว้ประมาณ {sec.toFixed(1)} วินาที</p>
}

/** แท็บ "เครื่องมือ": ค้นหา/แทนที่ ใช้กับทุกช็อต ส่งออกและสำรอง */
export function StudioBatchPanel() {
  const { draft, setShots, patch } = useDraft()
  const toast = useToast()
  const [find, setFind] = useState('')
  const [to, setTo] = useState('')
  const [cs, setCs] = useState(false)
  const [view, setView] = useState<Shot['view']>('mid')
  const [cam, setCam] = useState<Shot['cam']>('still')
  const file = useRef<HTMLInputElement>(null)
  const hits = useMemo(() => countMatches(draft.shots, find, cs), [draft.shots, find, cs])
  const name = safeName(draft.title)

  const replaceAll = () => {
    const r = findReplace(draft.shots, find, to, cs)
    if (!r.count) return
    setShots(r.shots)
    toast(`แทนที่ ${r.count} จุด`)
  }
  const copyScript = async () => toast((await copyText(toScriptText(draft.title, draft.shots))) ? 'คัดลอกบททั้งเรื่องแล้ว' : 'คัดลอกไม่สำเร็จ', 'ok')
  const restore = async (f: File | undefined) => {
    if (!f) return
    if (f.size > 2_000_000) { toast('ไฟล์ใหญ่เกินไป', 'error'); return }
    const r = parseBackup(await f.text())
    if (!r.ok) { toast(r.error, 'error'); return }
    if (!window.confirm(`กู้คืนบท ${r.shots.length} ช็อตจากไฟล์? (เลิกทำได้)`)) return
    setShots(r.shots)
    patch({ ...(r.title ? { title: r.title } : {}), caption: r.caption, hashtags: r.hashtags })
    toast('กู้คืนบทแล้ว')
  }
  const btn = 'rounded-full'

  return (
    <div className="space-y-5">
      <Panel title="ค้นหาและแทนที่" hint="เปลี่ยนคำในคำบรรยายทุกช็อตพร้อมกัน (เลิกทำได้)">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="คำที่ค้นหา"><input className="field" value={find} onChange={(e) => setFind(e.target.value)} placeholder="เช่น ดวงจันทร์" /></Field>
            <Field label="แทนที่ด้วย"><input className="field" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-[14px] text-ink-300"><input type="checkbox" checked={cs} onChange={(e) => setCs(e.target.checked)} />แยกตัวพิมพ์เล็ก/ใหญ่</label>
            <span role="status" className="text-[14px] text-ink-400">{find ? `พบ ${hits} จุด` : ''}</span>
            <Button size="sm" variant="primary" icon={Replace} className="ml-auto" disabled={!hits} onClick={replaceAll}>แทนที่ทั้งหมด</Button>
          </div>
        </div>
      </Panel>

      <Panel title="ใช้กับทุกช็อต" hint="ตั้งมุมภาพ/กล้องพร้อมกัน หรือสลับกล้องให้หลากหลายอัตโนมัติ">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="มุมภาพ">
              <select className="field" value={view} onChange={(e) => setView(e.target.value as Shot['view'])}>
                {(Object.keys(VIEW_LABEL) as Shot['view'][]).map((v) => <option key={v} value={v}>{VIEW_LABEL[v]}</option>)}
              </select>
            </Field>
            <Field label="กล้อง">
              <select className="field" value={cam} onChange={(e) => setCam(e.target.value as Shot['cam'])}>
                {(Object.keys(CAM_LABEL) as Shot['cam'][]).map((c) => <option key={c} value={c}>{CAM_LABEL[c]}</option>)}
              </select>
            </Field>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button size="sm" icon={Camera} onClick={() => { setShots(applyToAll(draft.shots, { view })); toast(`ตั้งมุมภาพ “${VIEW_LABEL[view]}” ให้ทุกช็อต`) }}>ใช้มุมภาพกับทุกช็อต</Button>
            <Button size="sm" icon={Camera} onClick={() => { setShots(applyToAll(draft.shots, { cam })); toast(`ตั้งกล้อง “${CAM_LABEL[cam]}” ให้ทุกช็อต`) }}>ใช้กล้องกับทุกช็อต</Button>
            <Button size="sm" icon={Shuffle} onClick={() => { setShots(varyCameras(draft.shots)); toast('สลับกล้องให้หลากหลายแล้ว') }}>สลับกล้องอัตโนมัติ</Button>
          </div>
        </div>
      </Panel>

      <Panel title="ส่งออกและสำรอง" hint="บทและคำบรรยายเป็นไฟล์ หรือสำรองไว้กู้คืนภายหลัง">
        <div className="flex flex-wrap gap-3">
          <Button size="sm" icon={ClipboardCopy} className={btn} onClick={copyScript}>คัดลอกบททั้งเรื่อง</Button>
          <Button size="sm" icon={FileDown} className={btn} onClick={() => saveText(`${name}.txt`, toScriptText(draft.title, draft.shots))}>บท (.txt)</Button>
          <Button size="sm" icon={FileDown} className={btn} onClick={() => saveText(`${name}.srt`, toSrt(draft.shots, draft.duration), 'application/x-subrip;charset=utf-8')}>คำบรรยาย (.srt)</Button>
          <Button size="sm" icon={FileDown} className={btn} onClick={() => saveText(`${name}-backup.json`, makeBackup(draft), 'application/json')}>สำรองบท (.json)</Button>
          <Button size="sm" icon={Upload} className={btn} onClick={() => file.current?.click()}>กู้คืนจากไฟล์สำรอง</Button>
          <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = '' }} />
        </div>
        <p className="mt-3 text-[13px] text-ink-400">เวลาใน .srt คำนวณจากความยาวช็อตที่ตั้งไว้ในสตูดิโอ อาจต่างจากเสียงพากย์จริงเล็กน้อย</p>
      </Panel>
    </div>
  )
}
