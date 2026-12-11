// แปลง Production JSON -> คำสั่งของเอนจินกระดาษตัด (public/engine) ไม่มีการเรียก AI
import { splitCaption, type Production } from '../../shared/director'

export interface Catalog {
  models: { id: string; kind: string; solemn: boolean }[]
  bgs: { id: string }[]
}

const POSE: Record<string, string> = {
  happy: 'cheer', pray: 'wai', serene: 'calm', shock: 'shock', worry: 'think', wonder: 'think',
  sad: 'tired', cry: 'tired', tired: 'tired', angry: 'point', shout: 'point', smile: 'wave',
}
const SLOTS = [['center'], ['left', 'right'], ['three-left', 'three-mid', 'three-right']]

export function toEngine(p: Production, catalog: Catalog, simple = false) {
  const models = new Map(catalog.models.map((m) => [m.id, m]))
  const bgs = new Set(catalog.bgs.map((b) => b.id))
  const duration = p.meta?.duration > 0 ? p.meta.duration : 120
  const each = duration / Math.max(1, p.timeline.length)
  let lastBg = 'field_day'
  let lastScene = ''
  let seen = new Set<string>()
  const cuts: number[] = []
  const times: { t0: number; t1: number }[] = []

  const shots = p.timeline.map((t, i) => {
    const start = Number.isFinite(t.start) ? t.start : i * each
    const end = Number.isFinite(t.end) && t.end > start ? t.end : start + each
    times.push({ t0: start + 0.14, t1: Math.max(start + 0.7, end - 0.22) })

    const bg = bgs.has(t.bg) ? t.bg : lastBg
    lastBg = bg
    const key = `${t.scene}|${bg}`
    const newScene = key !== lastScene
    if (newScene) {
      seen = new Set()
      if (i > 0) cuts.push(start)
    }
    lastScene = key

    const base = { say: splitCaption(String(t.say || '').trim() || '…'), bg, view: t.view || 'mid', cam: t.cam || 'drift' }
    if (simple) return base

    // ตัวละครที่ไม่มี asset ใช้ชาวบ้านแทน ส่วนของที่ไม่มีจะข้ามไป
    const ids = [...new Set((t.items || []).map((m) =>
      models.has(m) ? m : p.characters?.some((c) => c.model === m) ? 'man' : '',
    ).filter((m) => models.has(m)))]
    const people = ids.filter((m) => models.get(m)!.kind === 'person')
    const slots = SLOTS[people.length - 1]

    const items = ids.map((m) => {
      const info = models.get(m)!
      if (info.kind !== 'person') return { m }
      const n = people.indexOf(m)
      const first = !seen.has(m)
      seen.add(m)
      const talk = t.speaker === m
      let mood = t.mood || 'calm'
      if (info.solemn && !['calm', 'smile', 'serene', 'pray', 'closed'].includes(mood)) mood = 'calm'
      let pose = POSE[mood] ?? (talk ? 'point' : 'stand')
      if (info.solemn) pose = mood === 'pray' ? 'wai' : 'calm'
      const item: Record<string, unknown> = { m, mood, pose, talk }
      if (slots) item.at = slots[n]
      if (first && newScene && slots) {
        // เดินเข้าฉากจากขอบจอ
        const left = n < people.length / 2
        item.at = left ? 'far-left' : 'far-right'
        item.to = slots[n]
        item.flip = !left
      } else if (first) item.in = 'rise'
      if (first && talk) item.tag = p.characters?.find((c) => c.model === m)?.name
      return item
    })
    return { ...base, items }
  })

  return {
    story: {
      title: p.plan?.title || 'preview',
      ...(p.meta?.brand ? { brand: p.meta.brand } : {}),
      shots,
    },
    timing: { total: duration, shots: times },
    cuts,
  }
}
