import { useEffect, useState } from 'react'
import { call } from '../api'
import { NOTICE_ICON, useSession } from './LoginGate'
import { Modal } from './Modal'
import { Badge, Button, Card, Field, Segmented } from './ui'
import UsagePanel from './UsagePanel'
import BrainPanel from './BrainPanel'

type Row = {
  id: string; name: string; plan: string; quota: number; expires: string | null; banned: number; hint: string | null; note: string | null; created: string | null; activated: string | null
  copyable?: number; neurons30?: number; stories30?: number; aiToday?: number; ttsToday?: number
}
type Sent = { id: string; t: string; title: string; text: string; level: keyof typeof NOTICE_ICON; target: string }
type Data = { users: Row[]; notices: Sent[]; today: string }

const FILTERS = [['all', 'ทั้งหมด'], ['active', 'ใช้งานได้'], ['soon', 'ใกล้หมด'], ['expired', 'หมดอายุ'], ['banned', 'ระงับ']] as const
type Filter = (typeof FILTERS)[number][0]

export const daysLeft = (expires: string, today: string) => Math.round((Date.parse(expires) - Date.parse(today)) / 864e5)
export const thaiDate = (v: string | null) => (v ? new Date(v).toLocaleDateString('th-TH', { dateStyle: 'medium' }) : '-')

const is = (r: Row, f: Filter, today: string) => {
  const left = r.expires ? daysLeft(r.expires, today) : Infinity
  if (f === 'banned') return !!r.banned
  if (f === 'expired') return left < 0
  if (f === 'soon') return !r.banned && left >= 0 && left <= 3
  if (f === 'active') return !r.banned && left >= 0
  return true
}

export default function AdminPanel() {
  const { refresh } = useSession()
  const [data, setData] = useState<Data>({ users: [], notices: [], today: '' })
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const blank = { name: '', note: '', plan: 'free', quota: 20, days: 30, key: '' }
  const [f, setF] = useState(blank)
  const [n, setN] = useState({ title: '', text: '', level: 'info', target: 'all' })
  const [made, setMade] = useState<{ key: string; expires: string | null } | null>(null)
  const [copied, setCopied] = useState(false)
  const [doomed, setDoomed] = useState<Row | null>(null)
  const [view, setView] = useState<'users' | 'usage' | 'brain'>('users')
  const [copiedId, setCopiedId] = useState('')
  const [shown, setShown] = useState<{ name: string; key: string } | null>(null) // สำรองเมื่อเบราว์เซอร์ไม่ยอมคัดลอกอัตโนมัติ

  const load = () => call<Data>('/api/admin').then(setData).catch((e) => setMsg(e.message))
  useEffect(() => { load() }, [])

  const send = async <T,>(body: object, done: string): Promise<T | null> => {
    setBusy(true)
    try {
      const r = await call<T>('/api/admin', 'POST', body)
      setMsg(done)
      await load()
      return r
    } catch (e) {
      setMsg((e as Error).message)
      return null
    } finally {
      setBusy(false)
    }
  }
  const edit = (id: string, p: Partial<Row>) => setData((d) => ({ ...d, users: d.users.map((r) => (r.id === id ? { ...r, ...p } : r)) }))

  const create = async () => {
    const r = await send<{ key: string; expires: string | null }>({ action: 'create', ...f }, 'สร้างคีย์แล้ว')
    if (r) { setMade(r); setCopied(false); setF(blank) }
  }
  // คัดลอกคีย์ที่สร้างไปแล้ว: ขอคีย์เต็มจากเซิร์ฟเวอร์ (ถอดรหัสตอนกด ไม่ส่งมากับรายการ)
  const copyKey = async (r: Row) => {
    setBusy(true)
    try {
      const { key } = await call<{ key: string }>('/api/admin', 'POST', { action: 'reveal', id: r.id })
      try {
        await navigator.clipboard.writeText(key)
        setCopiedId(r.id)
        setTimeout(() => setCopiedId((x) => (x === r.id ? '' : x)), 2000)
      } catch {
        setShown({ name: r.name, key }) // iOS บางรุ่นไม่ให้คัดลอกหลังรอเซิร์ฟเวอร์ → เปิดให้กดคัดลอกเอง
        setCopied(false)
      }
    } catch (e) {
      setMsg((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const post = async () => {
    if (await send({ action: 'notice', ...n }, 'ส่งแจ้งเตือนแล้ว')) { setN({ ...n, title: '', text: '' }); refresh() }
  }

  const rows = data.users.filter(
    (r) => is(r, filter, data.today) && [r.name, r.note, r.hint].some((x) => (x ?? '').toLowerCase().includes(q.trim().toLowerCase())),
  )
  const stats: [string, Filter, string][] = [['ทั้งหมด', 'all', 'text-ink-100'], ['ใช้งานได้', 'active', 'text-emerald-700'], ['ใกล้หมด (≤3 วัน)', 'soon', 'text-amber-700'], ['หมดอายุ', 'expired', 'text-red-700']]
  const who = (t: string) => (t === 'all' ? 'ทุกคน' : data.users.find((u) => u.id === t)?.name ?? '-')

  return (
    <div className="space-y-5">
      <Segmented value={view} onChange={setView} options={[{ value: 'users', label: 'ผู้ใช้และคีย์' }, { value: 'usage', label: 'การใช้งาน AI / Neurons' }, { value: 'brain', label: 'NOAR Brain' }]} />
      {view === 'brain' ? <BrainPanel /> : view === 'usage' ? <UsagePanel /> : <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map(([label, key, color]) => (
          <Card key={key} className="p-4" onClick={() => setFilter(key)}>
            <div className={`font-display text-3xl font-bold ${color}`}>{data.users.filter((r) => is(r, key, data.today)).length}</div>
            <div className="text-xs text-ink-300">{label}</div>
          </Card>
        ))}
      </div>
      {msg && <p role="status" className="rounded-xl border border-gold-400/40 p-3 text-sm text-gold-300">{msg}</p>}

      <Card className="space-y-3 p-5">
        <h2 className="font-semibold text-ink-100">สร้างคีย์ใหม่</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="ชื่อผู้ใช้"><input className="field" maxLength={40} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="อายุการใช้งาน">
            <select className="field" value={f.days} onChange={(e) => setF({ ...f, days: +e.target.value })}>
              <option value={7}>7 วัน</option><option value={30}>30 วัน</option><option value={90}>90 วัน</option><option value={365}>1 ปี</option><option value={0}>ตลอดชีพ</option>
            </select>
          </Field>
          <Field label="แพ็กเกจ">
            <select className="field" value={f.plan} onChange={(e) => setF({ ...f, plan: e.target.value })}><option value="free">Free</option><option value="plus">Plus+</option></select>
          </Field>
          {f.plan === 'plus' && <Field label="โควตาต่อวัน"><input className="field" type="number" min={1} max={1000} value={f.quota} onChange={(e) => setF({ ...f, quota: +e.target.value })} /></Field>}
          <Field label="หมายเหตุ"><input className="field" maxLength={80} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
          <Field label="กำหนดคีย์เอง (ไม่บังคับ)"><input className="field" maxLength={64} placeholder="อย่างน้อย 8 ตัว" value={f.key} onChange={(e) => setF({ ...f, key: e.target.value })} /></Field>
        </div>
        <Button variant="primary" className="w-full" disabled={busy} onClick={create}>สร้างคีย์</Button>
      </Card>

      <div className="space-y-3">
        <input className="field" aria-label="ค้นหา" placeholder="ค้นหาชื่อ หมายเหตุ หรือคีย์" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          {FILTERS.map(([v, label]) => (
            <Button key={v} size="sm" variant={filter === v ? 'primary' : 'secondary'} aria-pressed={filter === v} onClick={() => setFilter(v)}>{label}</Button>
          ))}
        </div>
        {!rows.length && <p className="py-6 text-center text-sm text-ink-400">{data.users.length ? 'ไม่พบคีย์ที่ตรงกับตัวกรอง' : 'ยังไม่มีคีย์'}</p>}
        {rows.map((r) => {
          const left = r.expires ? daysLeft(r.expires, data.today) : null
          return (
            <Card key={r.id} className="space-y-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="break-words font-semibold text-ink-100">{r.name}</div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm text-ink-300">{r.hint ?? 'คีย์รุ่นเก่า'}</span>
                    {r.copyable
                      ? <button type="button" disabled={busy} onClick={() => copyKey(r)} className="rounded-md border border-ink-600 px-2 py-0.5 text-xs text-gold-300 hover:border-gold-400/60 disabled:opacity-50">{copiedId === r.id ? '✓ คัดลอกแล้ว' : 'คัดลอกคีย์'}</button>
                      : <span className="text-[11px] text-ink-500" title="คีย์ที่สร้างก่อนเวอร์ชันนี้ระบบเก็บไว้แค่ hash">คัดลอกไม่ได้ (คีย์รุ่นก่อน)</span>}
                  </div>
                </div>
                <Badge tone={r.banned || (left !== null && left < 0) ? 'red' : left !== null && left <= 3 ? 'gold' : 'green'}>
                  {r.banned ? 'ระงับ' : left === null ? 'ตลอดชีพ' : left < 0 ? 'หมดอายุ' : left === 0 ? 'หมดวันนี้' : `เหลือ ${left} วัน`}
                </Badge>
              </div>
              <p className="text-xs text-ink-400">
                {r.plan === 'plus' ? `Plus+ ${r.quota}/วัน` : 'Free'} · ถึง {r.expires ? thaiDate(r.expires) : 'ตลอดชีพ'} · สร้าง {thaiDate(r.created)} · {r.activated ? `เริ่มใช้ ${thaiDate(r.activated)}` : 'ยังไม่เคยล็อกอิน'}{r.note ? ` · ${r.note}` : ''}
              </p>
              <p className="text-xs text-ink-300">
                AI 30 วัน: <b className="text-ink-100">{(r.neurons30 ?? 0).toLocaleString('th-TH', { maximumFractionDigits: 1 })}</b> Neurons · {r.stories30 ?? 0} เรื่อง · วันนี้สร้าง {r.aiToday ?? 0} ครั้ง · เสียง {(r.ttsToday ?? 0).toLocaleString()} ตัวอักษร
              </p>
              <div className="flex flex-wrap gap-2">
                {r.expires && (
                  <select className="field !w-auto !py-1.5" aria-label="ต่ออายุ" value="" disabled={busy} onChange={(e) => send({ action: 'extend', id: r.id, days: +e.target.value }, `ต่ออายุ ${r.name} แล้ว`)}>
                    <option value="">ต่ออายุ…</option><option value="7">+7 วัน</option><option value="30">+30 วัน</option><option value="90">+90 วัน</option><option value="365">+1 ปี</option>
                  </select>
                )}
                <Button size="sm" onClick={() => setN({ ...n, target: r.id })}>แจ้งเตือน</Button>
                <Button size="sm" variant="danger" onClick={() => setDoomed(r)}>ลบ</Button>
              </div>
              <details>
                <summary className="cursor-pointer text-sm text-gold-300">แก้ไข</summary>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Field label="ชื่อ"><input className="field" value={r.name} onChange={(e) => edit(r.id, { name: e.target.value })} /></Field>
                  <Field label="หมายเหตุ"><input className="field" value={r.note ?? ''} onChange={(e) => edit(r.id, { note: e.target.value })} /></Field>
                  <Field label="แพ็กเกจ">
                    <select className="field" value={r.plan} onChange={(e) => edit(r.id, { plan: e.target.value })}><option value="free">Free</option><option value="plus">Plus+</option></select>
                  </Field>
                  {r.plan === 'plus' && <Field label="โควตาต่อวัน"><input className="field" type="number" value={r.quota} onChange={(e) => edit(r.id, { quota: +e.target.value })} /></Field>}
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!r.banned} onChange={(e) => edit(r.id, { banned: +e.target.checked })} /> ระงับคีย์</label>
                  <Button variant="primary" disabled={busy} onClick={() => send({ action: 'update', ...r }, 'บันทึกแล้ว')}>บันทึก</Button>
                </div>
              </details>
            </Card>
          )
        })}
      </div>

      <Card className="space-y-3 p-5">
        <h2 className="font-semibold text-ink-100">ส่งแจ้งเตือน</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="ถึง">
            <select className="field" value={n.target} onChange={(e) => setN({ ...n, target: e.target.value })}>
              <option value="all">ผู้ใช้ทุกคน</option>
              {data.users.map((u) => <option key={u.id} value={u.id}>{u.name} {u.hint ?? ''}</option>)}
            </select>
          </Field>
          <Field label="ประเภท">
            <select className="field" value={n.level} onChange={(e) => setN({ ...n, level: e.target.value })}><option value="info">📢 ประกาศ</option><option value="warn">⚠️ เตือน</option><option value="promo">🎁 โปรโมชัน</option></select>
          </Field>
        </div>
        <input className="field" aria-label="หัวข้อ" placeholder="หัวข้อ" maxLength={60} value={n.title} onChange={(e) => setN({ ...n, title: e.target.value })} />
        <textarea className="field" aria-label="ข้อความ" placeholder="ข้อความ" maxLength={500} value={n.text} onChange={(e) => setN({ ...n, text: e.target.value })} />
        <Button variant="primary" className="w-full" disabled={busy} onClick={post}>ส่งแจ้งเตือน</Button>
        {data.notices.map((x) => (
          <div key={x.id} className="flex items-start gap-3 border-t border-ink-700 pt-3 text-sm">
            <span>{NOTICE_ICON[x.level]}</span>
            <div className="min-w-0 flex-1 break-words">
              <b className="text-ink-100">{x.title}</b>
              <p className="text-ink-200">{x.text}</p>
              <small className="text-ink-400">ถึง {who(x.target)} · {thaiDate(x.t)}</small>
            </div>
            <Button size="sm" variant="danger" onClick={() => send({ action: 'deleteNotice', id: x.id }, 'ลบแจ้งเตือนแล้ว')}>ลบ</Button>
          </div>
        ))}
      </Card>

      </>}

      {shown && (
        <Modal title={`คีย์ของ ${shown.name}`} onClose={() => setShown(null)}>
          <div className="select-all break-all rounded-xl border border-dashed border-ink-300/60 p-3 font-mono text-lg text-ink-100">{shown.key}</div>
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={() => navigator.clipboard.writeText(shown.key).then(() => setCopied(true)).catch(() => {})}>{copied ? '✓ คัดลอกแล้ว' : 'คัดลอก'}</Button>
            <Button variant="primary" onClick={() => setShown(null)}>ปิด</Button>
          </div>
        </Modal>
      )}
      {made && (
        <Modal title="สร้างคีย์สำเร็จ" onClose={() => setMade(null)}>
          <p className="text-sm text-ink-300">คัดลอกได้เลย หรือกด "คัดลอกคีย์" ในรายการผู้ใช้ภายหลัง<br />{made.expires ? `ใช้ได้ถึง ${thaiDate(made.expires)}` : 'ใช้ได้ตลอดชีพ'}</p>
          <div className="select-all break-all rounded-xl border border-dashed border-ink-300/60 p-3 font-mono text-lg text-ink-100">{made.key}</div>
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={() => navigator.clipboard.writeText(made.key).then(() => setCopied(true)).catch(() => {})}>{copied ? '✓ คัดลอกแล้ว' : 'คัดลอก'}</Button>
            <Button variant="primary" onClick={() => setMade(null)}>เสร็จสิ้น</Button>
          </div>
        </Modal>
      )}
      {doomed && (
        <Modal title="ลบคีย์นี้?" onClose={() => setDoomed(null)}>
          <p className="text-sm text-ink-300">{doomed.name} {doomed.hint}<br />ผู้ใช้จะถูกออกจากระบบ และกู้คืนไม่ได้</p>
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={() => setDoomed(null)}>ยกเลิก</Button>
            <Button variant="danger" disabled={busy} onClick={async () => { await send({ action: 'delete', id: doomed.id }, 'ลบคีย์แล้ว'); setDoomed(null) }}>ลบถาวร</Button>
          </div>
        </Modal>
      )}
    </div>
  )
}
