import { useNavigate } from 'react-router-dom'
import { Check, Minus } from 'lucide-react'
import { RANK, useSession } from '../components/LoginGate'
import { PLANS, PLAN_DAYS, limitOf } from '../../shared/plans'
import { Badge, Button, Container, PageHeader, cn } from '../components/ui'

const n = (v: number | null) => (v === null ? 'ไม่จำกัด' : `${v} ครั้ง/วัน`)
const { free, plus, pro } = PLANS

type Feature = { text: string; on: boolean }
const tiers: { id: 'free' | 'plus' | 'pro'; name: string; price: number; features: Feature[] }[] = [
  { id: 'free', name: free.name, price: free.price, features: [
    { text: `สร้างคลิป ${n(free.clip)}`, on: true }, { text: `เจนบท ${n(free.ai)}`, on: true }, { text: 'ฟีเจอร์ทั้งหมดในสตูดิโอ', on: true },
    { text: 'อัปโหลดลง TikTok (API)', on: false }, { text: 'ระบบเจนตัวใหม่ฟรี', on: false },
  ] },
  { id: 'plus', name: plus.name, price: plus.price, features: [
    { text: `สร้างคลิป ${n(plus.clip)}`, on: true }, { text: `เจนบท ${n(plus.ai)}`, on: true }, { text: 'ฟีเจอร์ทั้งหมดในสตูดิโอ', on: true },
    { text: 'อัปโหลดลง TikTok (API)', on: false }, { text: 'ระบบเจนตัวใหม่ฟรี', on: false },
  ] },
  { id: 'pro', name: pro.name, price: pro.price, features: [
    { text: `สร้างคลิป ${n(pro.clip)}`, on: true }, { text: `เจนบท ${n(pro.ai)}`, on: true }, { text: 'ฟีเจอร์ทั้งหมดในสตูดิโอ', on: true },
    { text: 'อัปโหลดลง TikTok (API) · เร็วๆ นี้', on: true }, { text: 'ระบบเจนตัวใหม่ฟรี · เร็วๆ นี้', on: true },
  ] },
]

export default function Account() {
  const { me } = useSession()
  const nav = useNavigate()
  const admin = me.plan === 'admin'
  return (
    <Container wide className="pb-20">
      <PageHeader
        title="บัญชีของฉัน"
        subtitle={`${me.name} · แพ็กเกจ ${RANK[me.plan]} · วันนี้สร้างคลิปได้ ${n(limitOf(me.plan, 'clip'))} เจนบทได้ ${n(limitOf(me.plan, 'ai'))}`}
      />

      <h2 className="mb-8 text-center text-[28px] font-semibold leading-snug tracking-[-0.005em] sm:text-h2">เลือกแพ็กเกจที่เหมาะกับคุณ</h2>
      <div className="grid gap-5 lg:grid-cols-3">
        {tiers.map((t) => {
          const current = me.plan === t.id
          return (
            <section key={t.id} aria-label={`แพ็กเกจ ${t.name}`} className={cn('flex flex-col rounded-card p-8 sm:p-10', current ? 'bg-white shadow-[0_0_0_2px_#0071e3]' : 'bg-ink-800')}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[28px] font-semibold leading-snug">{t.name}</h3>
                {current && <Badge tone="gold">แพ็กเกจของคุณ</Badge>}
              </div>
              <div className="mt-3">
                <span className="text-[48px] font-semibold leading-none tracking-[-0.01em]">{t.price === 0 ? 'ฟรี' : `${t.price} ฿`}</span>
                {t.price > 0 && <span className="ml-2 text-[15px] text-ink-400">ต่อ {PLAN_DAYS} วัน</span>}
              </div>
              <ul className="mt-8 flex-1 space-y-3.5 border-t border-ink-600/60 pt-6">
                {t.features.map((f) => (
                  <li key={f.text} className={cn('flex gap-3 text-[15px]', f.on ? 'text-ink-100' : 'text-ink-500')}>
                    {f.on ? <Check size={18} strokeWidth={2.4} className="mt-0.5 shrink-0 text-gold-500" /> : <Minus size={18} className="mt-0.5 shrink-0" />}
                    <span>{f.text}</span>
                  </li>
                ))}
              </ul>
              {!admin && t.id === 'plus' && me.plan !== 'pro' && me.plan !== 'plus' && <Button className="mt-8 w-full" onClick={() => nav('/pay?plan=plus')}>เติม Plus+</Button>}
              {!admin && t.id === 'plus' && me.plan === 'plus' && <Button className="mt-8 w-full" onClick={() => nav('/pay?plan=plus')}>ต่ออายุ Plus+</Button>}
              {!admin && t.id === 'pro' && <Button variant="primary" className="mt-8 w-full" onClick={() => nav('/pay?plan=pro')}>{me.plan === 'pro' ? 'ต่ออายุ Pro' : 'เติม Pro'}</Button>}
            </section>
          )
        })}
      </div>
      {admin && <p className="mt-8 text-center text-[15px] text-ink-400">บัญชีผู้ดูแลใช้งานได้ไม่จำกัด การตรวจสลิปอยู่ใน Admin console</p>}
    </Container>
  )
}
