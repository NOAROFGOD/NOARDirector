import { useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { call } from '../api'
import { STORY_BUDGET } from '../../shared/budget'
import { Badge, Button, Card, Progress } from './ui'

type Sum = { n: number; s: number | null; f: number | null; q: number | null }
type Step = { model: string; neurons: number; measured: boolean }
type Story = { id: string; title: string; shots: number; updated: string; created: string | null; source: string | null; neurons: number | null; steps: string | null; duration: number | null; owner: string }
type Usage = {
  today: string
  freePerDay: number
  totals: { today: Sum; week: Sum; month: Sum; all: { n: number; c: number } }
  daily: { day: string; neurons: number; stories: number; failed: number; questions: number }[]
  tts: { day: string; chars: number }[]
  stories: Story[]
  failed: { t: string; source: string; neurons: number; owner: string }[]
  users: { user: string; name: string; hint: string | null; neurons: number; stories: number; questions: number; failed: number }[]
}

const nf = (n: number | null | undefined, d = 0) => (n ?? 0).toLocaleString('th-TH', { maximumFractionDigits: d })
const when = (v: string | null) => (v ? new Date(v).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' }) : '-')
const short = (m: string) => (m.includes('gemma') ? 'Gemma' : m.includes('glm') ? 'GLM' : m.split('/').pop())
const steps = (s: string | null): Step[] => { try { return JSON.parse(s ?? '[]') } catch { return [] } }

export default function UsagePanel() {
  const [u, setU] = useState<Usage | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const load = async () => {
    setBusy(true)
    try { setU(await call<Usage>('/api/admin?view=usage')); setErr('') } catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }
  useEffect(() => { load() }, [])

  if (!u) return <p className="py-8 text-center text-sm text-ink-400">{err || 'กำลังโหลด…'}</p>
  const { totals } = u
  const done = totals.month.s ?? 0
  const avg = done ? totals.month.n / Math.max(1, done + (totals.month.f ?? 0)) : 0
  const maxDay = Math.max(1, ...u.daily.map((d) => d.neurons))
  const ttsOf = new Map(u.tts.map((t) => [t.day, t.chars]))

  const cards: [string, string, string][] = [
    ['วันนี้', nf(totals.today.n, 1), `${nf(totals.today.s)} เรื่อง · ถาม ${nf(totals.today.q)} ครั้ง`],
    ['7 วัน', nf(totals.week.n, 1), `${nf(totals.week.s)} เรื่อง`],
    ['30 วัน', nf(totals.month.n, 1), `${nf(done)} เรื่อง · ล้ม ${nf(totals.month.f)}`],
    ['เฉลี่ยต่อเรื่อง (30 วัน)', nf(avg, 1), `งบ ${nf(STORY_BUDGET)} / เรื่อง`],
  ]

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-ink-100">การใช้งาน AI (Neurons)</h2>
        <Button size="sm" icon={RefreshCw} disabled={busy} onClick={load}>รีเฟรช</Button>
      </div>
      {err && <p role="alert" className="text-sm text-red-700">{err}</p>}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {cards.map(([label, value, sub]) => (
          <Card key={label} className="p-4">
            <div className="text-xs text-ink-300">{label}</div>
            <div className="font-display text-2xl font-bold text-ink-100">{value}</div>
            <div className="text-[11px] text-ink-400">{sub}</div>
          </Card>
        ))}
      </div>

      <Card className="space-y-2 p-4">
        <div className="flex justify-between text-xs text-ink-300">
          <span>วันนี้เทียบโควตาฟรีของ Workers AI (ทั้งบัญชี)</span>
          <span className="text-ink-100">{nf(totals.today.n, 1)} / {nf(u.freePerDay)}</span>
        </div>
        <Progress value={(totals.today.n / u.freePerDay) * 100} tone={totals.today.n > u.freePerDay ? 'red' : 'gold'} />
        <p className="text-[11px] text-ink-400">นับเฉพาะการเรียกจาก NOAR (ตัวเลขจาก usage จริงของ Workers AI ถ้ามี ไม่งั้นประเมินแบบเผื่อสูง) ตัวเลขทางการดูที่ Cloudflare Dashboard</p>
      </Card>

      <Card className="p-4">
        <h3 className="mb-3 text-sm font-medium text-ink-100">รายวัน (14 วัน)</h3>
        {!u.daily.length && <p className="text-xs text-ink-400">ยังไม่มีข้อมูล</p>}
        <div className="space-y-1.5">
          {u.daily.map((d) => (
            <div key={d.day} className="grid grid-cols-[72px_1fr_auto] items-center gap-2 text-xs">
              <span className="text-ink-300">{new Date(d.day).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}</span>
              <div className="h-2 rounded-full bg-ink-800"><div className="h-2 rounded-full bg-gold-400" style={{ width: `${(d.neurons / maxDay) * 100}%` }} /></div>
              <span className="text-right text-ink-200">
                {nf(d.neurons, 1)} <span className="text-ink-400">· {d.stories} เรื่อง{d.failed ? ` · ล้ม ${d.failed}` : ''}{ttsOf.get(d.day) ? ` · เสียง ${nf(ttsOf.get(d.day))} ตัวอักษร` : ''}</span>
              </span>
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-4">
        <h3 className="mb-3 text-sm font-medium text-ink-100">ต่อผู้ใช้ (30 วัน)</h3>
        {!u.users.length && <p className="text-xs text-ink-400">ยังไม่มีข้อมูล</p>}
        <div className="divide-y divide-ink-700">
          {u.users.map((x) => (
            <div key={x.user} className="flex items-center justify-between gap-2 py-2 text-sm">
              <div className="min-w-0">
                <div className="truncate text-ink-100">{x.name}</div>
                <div className="font-mono text-[11px] text-ink-400">{x.hint ?? (x.user === 'admin' ? 'ผู้ดูแล' : '')}</div>
              </div>
              <div className="shrink-0 text-right">
                <div className="text-ink-100">{nf(x.neurons, 1)} <span className="text-xs text-ink-400">Neurons</span></div>
                <div className="text-[11px] text-ink-400">{x.stories} เรื่อง · ถาม {x.questions}{x.failed ? ` · ล้ม ${x.failed}` : ''}</div>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-4">
        <h3 className="mb-3 text-sm font-medium text-ink-100">ต่อเรื่อง (ล่าสุด 100)</h3>
        {!u.stories.length && <p className="text-xs text-ink-400">ยังไม่มีเรื่อง</p>}
        <div className="divide-y divide-ink-700">
          {u.stories.map((s) => {
            const st = steps(s.steps)
            return (
              <div key={s.id} className="space-y-1 py-2.5 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="break-words text-ink-100">{s.title}</div>
                    <div className="text-[11px] text-ink-400">{s.owner} · {when(s.created ?? s.updated)} · {s.shots} ช็อต{s.duration ? ` · ${Math.round(s.duration)} วิ` : ''}</div>
                  </div>
                  <div className="shrink-0 text-right">
                    {s.neurons === null
                      ? <span className="text-xs text-ink-400">ไม่มีข้อมูล (ก่อน v9)</span>
                      : <span className={s.neurons > STORY_BUDGET ? 'text-red-700' : 'text-ink-100'}>{nf(s.neurons, 1)} <span className="text-xs text-ink-400">/ {nf(STORY_BUDGET)}</span></span>}
                    <div className="mt-0.5"><Badge tone={s.source === 'user' ? 'iris' : 'gold'}>{s.source === 'user' ? 'USER SCRIPT' : 'AI CREATOR'}</Badge></div>
                  </div>
                </div>
                {!!st.length && (
                  <div className="text-[11px] text-ink-400">
                    {st.map((x, i) => <span key={i}>{i ? ' + ' : ''}{short(x.model)} {nf(x.neurons, 1)}{x.measured ? '' : '*'}</span>)}
                  </div>
                )}
              </div>
            )
          })}
        </div>
        <p className="mt-2 text-[11px] text-ink-400">* = ค่าประเมิน (Workers AI ไม่ส่ง usage กลับ) · ตัวเลขต่อเรื่องไม่รวมขั้นถามรายละเอียด (≤ 60)</p>
      </Card>

      {!!u.failed.length && (
        <Card className="p-4">
          <h3 className="mb-2 text-sm font-medium text-ink-100">สร้างไม่สำเร็จแต่เสีย Neurons แล้ว</h3>
          {u.failed.map((f, i) => (
            <div key={i} className="flex justify-between py-1 text-xs text-ink-300">
              <span>{f.owner} · {when(f.t)} · {f.source === 'user' ? 'USER SCRIPT' : 'AI CREATOR'}</span>
              <span className="text-red-700">{nf(f.neurons, 1)}</span>
            </div>
          ))}
        </Card>
      )}
      <p className="text-center text-[11px] text-ink-400">รวมทั้งหมดตั้งแต่เริ่มบันทึก: {nf(totals.all.n, 1)} Neurons ({nf(totals.all.c)} ครั้ง)</p>
    </div>
  )
}
