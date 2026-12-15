import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

const tiles = [
  { t: 'คิดบทให้', d: 'พิมพ์หัวข้อ แล้วให้ AI เขียนเป็นฉาก', to: '/create', bg: 'from-[#000] to-[#16335c]', art: '✦' },
  { t: 'ใช้บทของคุณ', d: 'บทพูดเดิมทุกคำ AI ช่วยจัดภาพ', to: '/create', bg: 'from-[#2b0a3d] to-[#8944ab]', art: '✎' },
  { t: 'ดูและฟังก่อน', d: 'พรีวิวภาพกับเสียงในสตูดิโอ', to: '/studio', bg: 'from-[#04251f] to-[#0f7c66]', art: '▶' },
  { t: 'ส่งออกวิดีโอ', d: 'ทำคลิปแนวตั้งไว้โพสต์', to: '/render', bg: 'from-[#3a1300] to-[#c2540a]', art: '⬆' },
]

export default function Showcase() {
  const nav = useNavigate()
  const row = useRef<HTMLDivElement>(null)
  const [p, setP] = useState(0)
  const move = (dir: number) => row.current?.scrollBy({ left: dir * 300, behavior: 'smooth' })
  return (
    <section className="mt-12" aria-label="สิ่งที่ทำได้ใน NOAR">
      <h2 className="mb-5 px-5 text-h2">ทำหนังหนึ่งเรื่องใน NOAR</h2>
      <div ref={row} className="no-scrollbar flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-4"
        onScroll={(e) => { const el = e.currentTarget; setP(el.scrollLeft / Math.max(1, el.scrollWidth - el.clientWidth)) }}>
        {tiles.map((x) => (
          <button key={x.t} onClick={() => nav(x.to)}
            className={`relative h-[420px] w-[78vw] max-w-[340px] shrink-0 snap-start overflow-hidden rounded-card bg-gradient-to-b ${x.bg} p-7 text-left text-white shadow-lift`}>
            <span className="block text-h2 font-semibold">{x.t}</span>
            <span className="mt-2 block text-[17px] text-white/75">{x.d}</span>
            <span aria-hidden className="absolute -bottom-10 -right-2 text-[220px] leading-none text-white/15">{x.art}</span>
          </button>
        ))}
      </div>
      <div className="flex items-center gap-3 px-5">
        <div className="h-1 flex-1 rounded-full bg-ink-700"><div className="h-1 rounded-full bg-ink-100" style={{ width: `${25 + p * 75}%` }} /></div>
        <button aria-label="เลื่อนกลับ" onClick={() => move(-1)} className="h-12 w-12 rounded-full bg-ink-700 text-xl">‹</button>
        <button aria-label="เลื่อนต่อ" onClick={() => move(1)} className="h-12 w-12 rounded-full bg-ink-700 text-xl">›</button>
      </div>
    </section>
  )
}
