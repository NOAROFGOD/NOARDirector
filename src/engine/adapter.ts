// แปลง Production -> ข้อมูลของตัวเล่นเวกเตอร์ (ไม่มีการเรียก AI)
import { splitCaption, type Production } from '../../shared/director'

export function toEngine(p: Production) {
  const total = p.meta?.duration > 0 ? p.meta.duration : 120
  const each = total / Math.max(1, p.timeline.length)
  const times = p.timeline.map((t, i) => {
    const start = Number.isFinite(t.start) ? t.start : i * each
    const end = Number.isFinite(t.end) && t.end > start ? t.end : start + each
    return { t0: start + 0.14, t1: Math.max(start + 0.7, end - 0.22) }
  })
  return {
    story: {
      title: p.plan?.title || 'preview',
      ...(p.meta?.brand ? { brand: p.meta.brand } : {}),
      shots: p.timeline.map((t) => ({ say: splitCaption(String(t.say || '').trim() || '…') })),
      vector: p.vector,
    },
    timing: { total, shots: times },
    cuts: [] as number[],
  }
}
