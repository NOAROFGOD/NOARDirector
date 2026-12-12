import { Link } from 'react-router-dom'
import { RANK, useSession } from '../components/LoginGate'
import { PLANS, limitOf } from '../../shared/plans'

const n = (v: number | null) => (v === null ? 'ไม่จำกัด' : `${v}/วัน`)
const { free, plus, pro } = PLANS
const rows = [
  ['ราคา / 30 วัน', 'ฟรี', `${plus.price} ฿`, `${pro.price} ฿`],
  ['สร้างคลิป', n(free.clip), n(plus.clip), n(pro.clip)],
  ['เจนบท', n(free.ai), n(plus.ai), n(pro.ai)],
  ['ฟีเจอร์อื่นๆ', '✓', '✓', '✓'],
  ['อัปโหลดลง TikTok (API)', '—', '—', 'เร็วๆ นี้'],
  ['ระบบเจนตัวใหม่ฟรี', '—', '—', 'เร็วๆ นี้'],
]

export default function Account() {
  const { me } = useSession()
  return (
    <div className="space-y-5">
      <h1 className="text-xl font-semibold text-ink-100">บัญชีของฉัน</h1>
      <p className="text-sm text-ink-300">{me.name} · <b className="text-gold-500">{RANK[me.plan]}</b> · วันนี้สร้างคลิปได้ {n(limitOf(me.plan, 'clip'))} เจนบทได้ {n(limitOf(me.plan, 'ai'))}</p>
      <div className="overflow-x-auto rounded-xl border border-ink-700 bg-white">
        <table className="w-full text-center text-xs sm:text-sm">
          <thead><tr>{['สิทธิ์', 'ฟรี', 'Plus+', 'Pro'].map((h) => <th key={h} className="p-2 text-ink-100">{h}</th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r[0]} className="border-t border-ink-700">{r.map((c, i) => <td key={i} className="p-2 text-ink-300">{c}</td>)}</tr>)}</tbody>
        </table>
      </div>
      {me.plan === 'admin' && <Link to="/admin-slips" className="block text-sm underline">ตรวจสลิป (Admin)</Link>}
      {me.plan !== 'admin' && (
        <div className="grid grid-cols-2 gap-3">
          {me.plan !== 'pro' && <Link to="/pay?plan=plus" className="rounded-lg border border-gold-500 py-3 text-center text-sm font-semibold text-gold-500">เติม Plus+</Link>}
          <Link to="/pay?plan=pro" className="rounded-lg bg-gold-500 py-3 text-center text-sm font-semibold text-white">เติม Pro</Link>
        </div>
      )}
    </div>
  )
}
