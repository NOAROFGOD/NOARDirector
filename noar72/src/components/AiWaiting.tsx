import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import { Progress, cn } from './ui'

/** หน้ารอ AI กลาง: เต็มจอสีขาวแบบหน้า “กำลังตั้งค่า” ของ Apple บอกเฉพาะว่า AI กำลังทำอะไร (ไม่แสดง Neurons) */
export default function AiWaiting({ label, model = 'NOAR AI', pct, stages, stage = 0, action }: {
  label: string; model?: string; pct?: number; stages?: string[]; stage?: number; action?: ReactNode
}) {
  const [secs, setSecs] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setSecs((s) => s + 1), 1000)
    const old = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { clearInterval(t); document.body.style.overflow = old }
  }, [])
  return (
    <div className="!m-0 fixed inset-0 z-50 overflow-y-auto bg-white">
      <div className="grid min-h-full place-items-center px-6 py-10">
        <div className="w-full max-w-md text-center">
          <span className="mx-auto mb-6 block h-12 w-12 animate-spin rounded-full border-[3px] border-ink-700 border-t-gold-500 motion-reduce:animate-none" aria-hidden />
          <span className="inline-block rounded-full bg-ink-800 px-3 py-1 text-[12px] font-medium text-ink-400">{model}</span>
          <p role="status" className="mb-8 mt-4 text-[26px] font-semibold leading-snug tracking-[-0.005em] text-ink-100 [text-wrap:balance]">{label}</p>
          {pct === undefined
            ? <div className="h-1 animate-pulse rounded-full bg-gold-500/40" />
            : <Progress value={pct} />}
          <div className="mt-2.5 flex justify-between text-[12px] tabular-nums text-ink-400">
            <span>{secs} วินาที</span>{pct !== undefined && <span>{Math.round(pct)}%</span>}
          </div>
          {stages && (
            <ol className="mt-10 grid grid-cols-3 gap-2">
              {stages.map((t, i) => (
                <li key={t} aria-current={i === stage ? 'step' : undefined} className={cn('flex flex-col items-center gap-2 text-[13px] transition', i === stage ? 'font-semibold text-ink-100' : i < stage ? 'text-ink-300' : 'text-ink-500')}>
                  <span className={cn('grid h-7 w-7 place-items-center rounded-full text-[12px] font-semibold', i < stage ? 'bg-gold-500 text-white' : i === stage ? 'bg-ink-100 text-white' : 'bg-ink-700 text-ink-400')}>
                    {i < stage ? <Check size={14} strokeWidth={3} /> : i + 1}
                  </span>
                  {t}
                </li>
              ))}
            </ol>
          )}
          <p className="mt-10 text-[13px] text-ink-400">อย่าปิดหน้านี้จนกว่าจะเสร็จ</p>
          {action && <div className="mt-4">{action}</div>}
        </div>
      </div>
    </div>
  )
}
