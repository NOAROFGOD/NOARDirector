// แปลง Production JSON -> คำสั่งของเอนจินกระดาษตัด (public/engine) ไม่มีการเรียก AI
import { engineOverlays, splitCaption, type Production } from '../../shared/director'
import { upgradeBg } from '../../shared/engine-catalog'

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
  if (p.vector) simple = true // ไม่ใช้ตัวละคร HUD และเอฟเฟกต์จากคลัง
  const models = new Map(catalog.models.map((m) => [m.id, m]))
  const bgs = new Set(catalog.bgs.map((b) => b.id))
  const duration = p.meta?.duration > 0 ? p.meta.duration : 120
  const each = duration / Math.max(1, p.timeline.length)
  let lastBg = 'village_day'
  let lastScene = ''
  let seen = new Set<string>()
  const cuts: number[] = []
  const times: { t0: number; t1: number }[] = []

  const shots = p.timeline.map((t, i) => {
    const start = Number.isFinite(t.start) ? t.start : i * each
    const end = Number.isFinite(t.end) && t.end > start ? t.end : start + each
    times.push({ t0: start + 0.14, t1: Math.max(start + 0.7, end - 0.22) })

    const wanted = upgradeBg(t.bg)
    const bg = bgs.has(wanted) ? wanted : lastBg
    lastBg = bg
    const key = `${t.scene}|${bg}`
    const newScene = key !== lastScene
    if (newScene) {
      seen = new Set()
      if (i > 0 && !(t.trans && !simple)) cuts.push(start) // มีทรานซิชันแล้ว ไม่ซ้อนแผ่นกวาดเดิม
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
    // ท่า/ของถือที่ AI Director เลือกจากคลัง ใช้กับตัวละครหลัก (คนพูด ไม่งั้นคนแรก) ตัวอื่นใช้ท่าตามอารมณ์
    const lead = people.includes(t.speaker) ? t.speaker : people[0]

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
      else if (m === lead && t.pose) pose = t.pose
      const item: Record<string, unknown> = { m, mood, pose, talk }
      if (m === lead && t.hold && !info.solemn) item.hold = t.hold
      // ยืนประจำตำแหน่ง ไม่เดินเข้าออก ฉากใหม่ค่อยๆ ปรากฏ
      if (slots) item.at = slots[n]
      if (first) item.in = 'fade'
      if (item.pose === 'walk' || item.pose === 'run') item.pose = 'stand'
      if (first && talk) item.tag = p.characters?.find((c) => c.model === m)?.name
      return item
    })
    return { ...base, items, ...(t.fx?.length ? { fx: t.fx } : {}), ...(t.card ? { card: t.card } : {}), ...(t.hud ? { hud: t.hud } : {}), ...(t.trans ? { trans: t.trans } : {}), ...(typeof t.light === 'number' && t.light > 0 ? { light: t.light } : {}), ...engineOverlays(t) }
  })

  return {
    story: {
      title: p.plan?.title || 'preview',
      ...(p.meta?.brand ? { brand: p.meta.brand } : {}),
      shots,
      ...(p.vector ? { vector: p.vector } : {}),
    },
    timing: { total: duration, shots: times },
    cuts: p.vector ? [] : cuts,
  }
}
