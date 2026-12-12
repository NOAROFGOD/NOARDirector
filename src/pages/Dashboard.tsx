import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Clapperboard, Film, Plus } from 'lucide-react'
import AdminPanel, { daysLeft, thaiDate } from '../components/AdminPanel'
import { NOTICE_ICON, RANK, useSession, type Usage } from '../components/LoginGate'
import MyCloudClips from '../components/MyCloudClips'
import { SavedProjects } from '../components/ProjectTools'
import { Panel, Progress, Tabs, cn } from '../components/ui'
import BoostToggle from '../components/BoostToggle'

function Quota({ label, unit, u, className }: { label: string; unit: string; u: Usage; className?: string }) {
  const full = u.limit !== null && u.used >= u.limit
  return (
    <div className={cn('space-y-2 p-5', className)}>
      <div className="text-xs font-medium text-ink-400">{label}</div>
      <div className="font-display text-2xl font-bold text-ink-100">
        {u.used.toLocaleString()}<span className="text-sm font-normal text-ink-400"> / {u.limit === null ? 'ไม่จำกัด' : u.limit.toLocaleString()} {unit}</span>
      </div>
      <Progress value={u.limit ? (u.used / u.limit) * 100 : 0} tone={full ? 'red' : 'gold'} />
    </div>
  )
}

export default function Dashboard() {
  const { me, refresh } = useSession()
  const [tab, setTab] = useState<'mine' | 'admin'>('mine')
  useEffect(() => { refresh() }, [refresh]) // ตัวเลขโควตาล่าสุดทุกครั้งที่เปิดหน้า

  const admin = me.plan === 'admin'
  const left = me.expires ? daysLeft(me.expires, me.today) : null
  const info = [
    ['License Key', admin ? 'รหัสผู้ดูแล' : me.hint ?? 'คีย์รุ่นเก่า'],
    ['เริ่มใช้', thaiDate(me.activated)],
    ['หมดอายุ', me.expires ? thaiDate(me.expires) : 'ตลอดชีพ'],
    ['คงเหลือ', left === null ? 'ไม่จำกัด' : left === 0 ? 'หมดวันนี้' : `${left} วัน`],
  ]

  return (
    <div className="space-y-6">
      {/* แบนเนอร์ต้อนรับ + ทางลัด */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-gold-500 via-gold-400 to-iris-500 p-6 text-white shadow-pop sm:p-8">
        <div aria-hidden className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-white/10" />
        <div aria-hidden className="pointer-events-none absolute -bottom-24 right-24 h-48 w-48 rounded-full bg-white/10" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="min-w-0">
            <span className="inline-flex items-center rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-semibold tracking-wider">ยศ {RANK[me.plan]}</span>
            <h1 className="mt-3 font-display text-2xl font-bold tracking-tight sm:text-3xl">สวัสดี, {me.name}</h1>
            <p className="mt-1 text-sm text-white/80">พร้อมทำหนังเรื่องใหม่หรือยัง? เริ่มจากไอเดียเดียวก็พอ</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/create" className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-gold-600 shadow-sm transition hover:bg-white/90"><Plus size={18} /> สร้างหนังใหม่</Link>
            <Link to="/movies" className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-3 text-sm font-medium text-white transition hover:bg-white/25"><Film size={17} /> หนังของฉัน</Link>
            <Link to="/render" className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-3 text-sm font-medium text-white transition hover:bg-white/25"><Clapperboard size={17} /> เรนเดอร์</Link>
          </div>
        </div>
      </section>

      {admin && <Tabs value={tab} onChange={setTab} options={[{ value: 'mine', label: 'ข้อมูลของฉัน' }, { value: 'admin', label: 'จัดการผู้ใช้' }]} />}
      {admin && <BoostToggle />}

      {admin && tab === 'admin' ? (
        <AdminPanel />
      ) : (
        <>
          {/* โควตาวันนี้ */}
          <Panel title="การใช้งานวันนี้" hint={me.plan === 'free' ? 'แพ็ก Free นับโควตาคลิปและ AI รวมต่ออุปกรณ์และเครือข่ายด้วย' : undefined} bodyClassName="p-0">
            <div className="grid divide-ink-700 sm:grid-cols-3 sm:divide-x">
              <Quota label="เรนเดอร์คลิป" unit="คลิป" u={me.usage.clip} />
              <Quota label="สร้างบทด้วย AI" unit="ครั้ง" u={me.usage.ai} className="border-t border-ink-700 sm:border-t-0" />
              <Quota label="เสียงพากย์" unit="ตัวอักษร" u={me.usage.tts} className="border-t border-ink-700 sm:border-t-0" />
            </div>
          </Panel>

          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
            <div className="min-w-0 space-y-6">
              <SavedProjects />
              <MyCloudClips />
            </div>
            <div className="space-y-6">
              <Panel title="บัญชี" action={<Link to="/settings" className="inline-flex items-center gap-1 text-xs font-medium text-gold-500 hover:underline">ตั้งค่า <ArrowRight size={12} /></Link>}>
                <dl className="divide-y divide-ink-700 text-sm">
                  {info.map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                      <dt className="text-ink-400">{k}</dt>
                      <dd className="min-w-0 break-words text-right font-medium text-ink-100">{v}</dd>
                    </div>
                  ))}
                </dl>
                {left !== null && left <= 3 && <p role="status" className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-700">คีย์ใกล้หมดอายุ ติดต่อผู้ดูแลเพื่อต่ออายุ</p>}
              </Panel>
              {me.notices.length > 0 && (
                <Panel title="แจ้งเตือน" hint={`${me.notices.length} รายการ`}>
                  <ul className="space-y-3">
                    {me.notices.map((n) => (
                      <li key={n.id} className="flex gap-3 border-t border-ink-700 pt-3 text-sm first:border-t-0 first:pt-0">
                        <span>{NOTICE_ICON[n.level]}</span>
                        <div className="min-w-0 break-words">
                          <b className="text-ink-100">{n.title}</b>
                          <p className="whitespace-pre-line text-ink-300">{n.text}</p>
                          <small className="text-ink-400">{thaiDate(n.t)}</small>
                        </div>
                      </li>
                    ))}
                  </ul>
                </Panel>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
