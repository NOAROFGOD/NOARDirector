import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Clapperboard, Film, LogOut, Plus } from 'lucide-react'
import AdminPanel, { daysLeft, thaiDate } from '../components/AdminPanel'
import { NOTICE_ICON, RANK, useSession, type Usage } from '../components/LoginGate'
import MyCloudClips from '../components/MyCloudClips'
import { SavedProjects } from '../components/ProjectTools'
import { Badge, Button, Card, Progress, Segmented } from '../components/ui'

function Quota({ label, unit, u }: { label: string; unit: string; u: Usage }) {
  const full = u.limit !== null && u.used >= u.limit
  return (
    <Card className="space-y-2 p-4">
      <div className="text-xs text-ink-300">{label}</div>
      <div className="font-display text-2xl font-semibold text-white">
        {u.used.toLocaleString()}<span className="text-sm text-ink-400"> / {u.limit === null ? 'ไม่จำกัด' : u.limit.toLocaleString()} {unit}</span>
      </div>
      <Progress value={u.limit ? (u.used / u.limit) * 100 : 0} tone={full ? 'red' : 'gold'} />
    </Card>
  )
}

export default function Dashboard() {
  const nav = useNavigate()
  const { me, refresh, logout } = useSession()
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
  const links = [
    { to: '/movies', label: 'หนังของฉัน', icon: Film },
    { to: '/render', label: 'งานเรนเดอร์', icon: Clapperboard },
  ]
  return (
    <div className="space-y-5">
      <Card className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs text-ink-400">สวัสดี</div>
            <h1 className="break-words font-display text-3xl font-extrabold text-white">{me.name}</h1>
            <div className="mt-2"><Badge tone={admin ? 'gold' : me.plan === 'plus' ? 'green' : 'gray'}>ยศ {RANK[me.plan]}</Badge></div>
          </div>
          <Button size="sm" icon={LogOut} onClick={logout}>ออกจากระบบ</Button>
        </div>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {info.map(([k, v]) => (
            <div key={k} className="min-w-0 rounded-xl bg-ink-850 p-3">
              <dt className="text-[11px] text-ink-400">{k}</dt>
              <dd className="mt-0.5 break-words text-sm font-medium text-white">{v}</dd>
            </div>
          ))}
        </dl>
        {left !== null && left <= 3 && <p role="status" className="text-sm text-amber-300">คีย์ใกล้หมดอายุ ติดต่อผู้ดูแลเพื่อต่ออายุ</p>}
      </Card>

      {admin && (
        <Segmented value={tab} onChange={setTab} options={[{ value: 'mine', label: 'ข้อมูลของฉัน' }, { value: 'admin', label: 'จัดการผู้ใช้' }]} />
      )}

      {admin && tab === 'admin' ? (
        <AdminPanel />
      ) : (
        <>
          <section className="space-y-2">
            <h2 className="font-medium text-white">การใช้งานวันนี้</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <Quota label="เรนเดอร์คลิป" unit="คลิป" u={me.usage.clip} />
              <Quota label="สร้างบทด้วย AI" unit="ครั้ง" u={me.usage.ai} />
              <Quota label="เสียงพากย์" unit="ตัวอักษร" u={me.usage.tts} />
            </div>
            {me.plan === 'free' && <p className="text-xs text-ink-400">แพ็ก Free นับโควตาคลิปและ AI รวมต่ออุปกรณ์และเครือข่ายด้วย</p>}
          </section>

          <button onClick={() => nav('/create')} className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-gold-400 to-gold-300 font-semibold text-ink-950">
            <Plus size={18} /> สร้างหนังเรื่องใหม่
          </button>
          <div className="grid grid-cols-3 gap-3">
            {links.map(({ to, label, icon: Icon }) => (
              <button key={to} onClick={() => nav(to)} className="rounded-2xl border border-ink-700 bg-ink-800 p-4 text-sm text-ink-100">
                <Icon className="mx-auto mb-2 text-gold-400" />{label}
              </button>
            ))}
          </div>

          {me.notices.length > 0 && (
            <Card className="space-y-3 p-5">
              <h3 className="font-medium text-white">แจ้งเตือน</h3>
              {me.notices.map((n) => (
                <div key={n.id} className="flex gap-3 border-t border-ink-700 pt-3 text-sm">
                  <span>{NOTICE_ICON[n.level]}</span>
                  <div className="min-w-0 break-words">
                    <b className="text-white">{n.title}</b>
                    <p className="whitespace-pre-line text-ink-200">{n.text}</p>
                    <small className="text-ink-400">{thaiDate(n.t)}</small>
                  </div>
                </div>
              ))}
            </Card>
          )}

          <SavedProjects />
          <MyCloudClips />
        </>
      )}
    </div>
  )
}
