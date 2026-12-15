import { useEffect, useState } from 'react'

const SLIDES = [
  { src: '/banner/glm.jpg', alt: 'Legacy GLM 5.3 Director artwork — NOAR now uses GPT-OSS Master Director' },
  { src: '/banner/deepseek.jpg', alt: 'DeepSeek V4.1 Flash 1214 ใช้สร้างและซ่อม SVG' },
]

export default function BannerCarousel() {
  const [i, setI] = useState(0)
  const [touchX, setTouchX] = useState<number | null>(null)
  const go = (n: number) => setI((n + SLIDES.length) % SLIDES.length)
  // เลื่อนเองทุก 5 วินาที เริ่มนับใหม่เมื่อผู้ใช้เปลี่ยนภาพ
  useEffect(() => {
    const t = setTimeout(() => go(i + 1), 5000)
    return () => clearTimeout(t)
  }, [i])

  return (
    <div className="mx-auto max-w-5xl px-4" aria-roledescription="carousel">
      <div
        className="overflow-hidden rounded-2xl"
        onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
        onTouchEnd={(e) => {
          const dx = touchX === null ? 0 : e.changedTouches[0].clientX - touchX
          if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1))
        }}
      >
        <div className="flex transition-transform duration-500" style={{ transform: `translateX(-${i * 100}%)` }}>
          {SLIDES.map((s) => <img key={s.src} src={s.src} alt={s.alt} className="aspect-video w-full shrink-0 object-cover" />)}
        </div>
      </div>
      <div className="mt-2 flex justify-center">
        {SLIDES.map((s, n) => (
          <button key={s.src} type="button" aria-label={`ภาพที่ ${n + 1}`} aria-current={n === i} onClick={() => go(n)} className="p-2">
            <span className={`block h-2 rounded-full transition-all ${n === i ? 'w-6 bg-[#0071e3]' : 'w-2 bg-black/20'}`} />
          </button>
        ))}
      </div>
    </div>
  )
}
