import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { Check, Sparkles } from 'lucide-react'
import { Progress, cn } from './ui'

/** หน้ารอ AI กลาง: บอกเฉพาะว่า AI กำลังทำอะไร (ไม่แสดง Neurons) */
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
    <div className="!m-0 fixed inset-0 z-50 overflow-y-auto bg-ink-900">
      <div className="grid min-h-full place-items-center p-4">
        <div className="w-full max-w-md rounded-3xl border border-ink-700 bg-white p-6 text-center shadow-card">
          <span className="mx-auto grid h-14 w-14 animate-pulse place-items-center rounded-2xl bg-gold-400/10 text-gold-400 motion-reduce:animate-none"><Sparkles size={26} /></span>
          <div className="mt-4 flex items-center justify-center gap-2 text-xs font-semibold tracking-wider text-gold-500">
            NOAR AI DIRECTOR <span className="rounded-full border border-gold-400/20 bg-gold-400/10 px-2 py-0.5 text-[10px]">{model}</span>
          </div>
          <p role="status" className="mb-5 mt-3 text-lg font-semibold leading-snug text-ink-100">{label}</p>
          {pct === undefined
            ? <div className="h-1.5 animate-pulse rounded-full bg-gold-400/40" />
            : <Progress value={pct} />}
          <div className="mt-2 flex justify-between text-xs tabular-nums text-ink-400">
            <span>{secs} วินาที</span>{pct !== undefined && <span>{Math.round(pct)}%</span>}
          </div>
          {stages && (
            <ol className="mt-5 grid grid-cols-3 gap-2">
              {stages.map((t, i) => (
                <li key={t} className={cn('rounded-xl border px-2 py-3 text-xs', i === stage ? 'border-gold-400/40 bg-gold-400/10 font-semibold text-gold-500' : 'border-ink-700 bg-ink-850 text-ink-400')}>
                  <span className="mx-auto mb-1.5 grid h-6 w-6 place-items-center rounded-full bg-white text-[11px] font-semibold shadow-sm">{i < stage ? <Check size={13} /> : i + 1}</span>
                  {t}
                </li>
              ))}
            </ol>
          )}
          <p className="mt-5 text-[11px] text-ink-500">อย่าปิดหน้านี้จนกว่าจะเสร็จ</p>
          {action && <div className="mt-3">{action}</div>}
        </div>
      </div>
    </div>
  )
}
