// เอาการ์ดความรู้ไปใช้กับภาพจริง: (1) สร้างคำแนะนำรายช็อตให้โมเดลจัดภาพ
// (2) เติมช่องที่โมเดลไม่ได้เลือกหรือเลือกเป็นค่ากลางๆ (3) แก้ข้อผิดพลาดภาพด้วยโค้ด
// ไม่แตะบทพูดเด็ดขาด
import { CAMS, HELDS, HUDS, MOODS, POSES, SHOT_FX, TRANSITIONS, VIEWS, type Plan, type PlanShot } from '../director'
import { ENGINE_MODELS } from '../engine-catalog'
import { matchCues, type CraftCard } from './retrieve.js'

const PRIORITY = ['emo', 'prop', 'psy', 'rel', 'fx', 'cam', 'hud', 'dlg']
const ALLOWED: Record<string, readonly string[]> = { mood: MOODS, pose: POSES, view: VIEWS, cam: CAMS, fx: SHOT_FX, hud: HUDS, hold: HELDS, trans: TRANSITIONS }
const TEXT_FREE_HUD = ['warning', 'target', 'scan', 'rec'] // HUD ชนิดอื่นต้องมีข้อความ/ตัวเลข ห้ามให้โค้ดแต่งเอง
const PROPS = ENGINE_MODELS.filter(([id]) => id.startsWith('th_')).map(([id, th]) => [id, th] as const)

export interface ShotHint { n: number; cards: CraftCard[]; apply: Record<string, string>; from: Record<string, string> }
export interface Change { n: number; field: string; to: string; card?: string; rule?: string }

export function shotHints(shots: { say?: unknown; scene?: unknown }[], cards: CraftCard[]): ShotHint[] {
  return shots.map((s, i) => {
    const hits = matchCues(String(s.say ?? ''), cards.filter((c) => c.cat !== 'dir'))
      .sort((a, b) => PRIORITY.indexOf(a.card.cat) - PRIORITY.indexOf(b.card.cat)).slice(0, 3)
    const apply: Record<string, string> = {}
    const from: Record<string, string> = {}
    for (const { card } of hits)
      for (const [k, v] of Object.entries(card.apply))
        if (!apply[k] && ALLOWED[k]?.includes(v)) { apply[k] = v; from[k] = card.id }
    return { n: i + 1, cards: hits.map((h) => h.card), apply, from }
  })
}

/** ข้อความแนบให้โมเดลจัดภาพ: คำอธิบายการ์ดครั้งเดียว แล้วบอกรายช็อต */
export function formatHints(hints: ShotHint[], maxChars = 2000) {
  const active = hints.filter((h) => h.cards.length)
  if (!active.length) return ''
  let text = 'คำแนะนำรายช็อตจาก NOAR Brain (ทำตามเมื่อไม่ขัดกับบท):'
  const explained = new Set<string>()
  for (const h of active) {
    let line = `\nช็อต ${h.n}: ${Object.entries(h.apply).map(([k, v]) => `${k === 'hud' ? 'hudType' : k}=${v}`).join(' ')}`
    const c = h.cards[0]
    if (!explained.has(c.id)) line += ` | ${c.name}: ${c.do}`
    if (text.length + line.length > maxChars) break
    explained.add(c.id)
    text += line
  }
  return text
}

export function applyCraft(plan: Plan, hints: ShotHint[]): { plan: Plan; changes: Change[] } {
  const changes: Change[] = []
  const n = plan.shots.length
  let fxLeft = Math.ceil(n / 4)
  let holdLeft = Math.ceil(n / 3) - plan.shots.filter((s) => s.hold).length // กติกาเดียวกับ prompt: ถือของราวหนึ่งในสาม
  let hudLeft = Math.ceil(n / 8)
  const shots = plan.shots.map((s) => ({ ...s, items: [...s.items] }))
  shots.forEach((s, i) => {
    const h = hints[i]
    if (!h) return
    const set = <K extends keyof PlanShot>(k: K, v: PlanShot[K], field: string, shown: string) => {
      s[k] = v
      changes.push({ n: i + 1, field, to: shown, card: h.from[field] })
    }
    const a = h.apply
    if (a.mood && s.mood === 'calm' && a.mood !== 'calm') set('mood', a.mood, 'mood', a.mood)
    if (a.view && s.view === 'mid' && a.view !== 'mid' && !s.card) set('view', a.view as PlanShot['view'], 'view', a.view)
    if (a.cam && s.cam === 'drift' && a.cam !== 'drift') set('cam', a.cam as PlanShot['cam'], 'cam', a.cam)
    // บทบอกท่าไว้แล้ว (ยืน/เดิน/วิ่ง/นั่ง) ห้ามการ์ดสั่งท่าอื่นทับ
    if (a.pose && !s.pose && !/ยืน|เดิน|วิ่ง|นั่ง/.test(s.say)) set('pose', a.pose as PlanShot['pose'], 'pose', a.pose)
    if (a.hold && !s.hold && holdLeft > 0 && a.hold !== shots[i - 1]?.hold && holdLeft--) set('hold', a.hold as PlanShot['hold'], 'hold', a.hold)
    if (a.fx && !s.fx?.length && fxLeft > 0) { fxLeft--; set('fx', [a.fx as (typeof SHOT_FX)[number]], 'fx', a.fx) }
    if (a.hud && TEXT_FREE_HUD.includes(a.hud) && !s.hud && !s.card && !shots[i - 1]?.hud && hudLeft > 0) {
      hudLeft--
      set('hud', { type: a.hud as (typeof HUDS)[number] }, 'hud', a.hud)
    }
    if (a.trans && !s.trans && i > 0 && s.scene !== shots[i - 1].scene) set('trans', a.trans as PlanShot['trans'], 'trans', a.trans)
    const prop = PROPS.find(([id, th]) => s.say.includes(th) && !s.items.includes(id))
    if (prop && s.items.length < 3) {
      s.items.push(prop[0])
      changes.push({ n: i + 1, field: 'items', to: prop[0], rule: 'บทพูดถึงพร็อพ' })
    }
  })
  return { plan: { ...plan, shots }, changes }
}

/** แก้ข้อผิดพลาดภาพที่ตรวจได้แน่นอน */
export function repairPlan(plan: Plan): { plan: Plan; changes: Change[] } {
  const changes: Change[] = []
  const log = (i: number, field: string, to: string, rule: string) => changes.push({ n: i + 1, field, to, rule })
  const shots = plan.shots.map((s) => ({ ...s }))
  const maxHud = Math.ceil(shots.length / 4)
  let huds = 0
  shots.forEach((s, i) => {
    const p = shots[i - 1], pp = shots[i - 2]
    // Held phone is rendered on the character's hand; remove the duplicate free-standing prop.
    if (s.hold === 'phone' && s.items.includes('smartphone')) {
      s.items = s.items.filter((item) => item !== 'smartphone')
      log(i, 'items', 'smartphone attached to character hand', 'ป้องกันมือถือซ้ำ/ลอยกลางเฟรม')
    }
    if (s.card) {
      if (s.view === 'close' || s.view === 'face') { s.view = 'mid'; log(i, 'view', 'mid', 'การ์ดอ่านไม่ทันในภาพใกล้') }
      if (s.cam !== 'still' && s.cam !== 'drift') { s.cam = 'still'; log(i, 'cam', 'still', 'การ์ดต้องใช้กล้องนิ่ง') }
      if (s.hud) { delete s.hud; log(i, 'hud', '', 'HUD ทับการ์ด') }
    }
    if (s.hud && (p?.hud || huds >= maxHud)) { delete s.hud; log(i, 'hud', '', 'HUD ติดกันหรือมากเกิน') }
    if (s.hud) huds++
    if (pp && p.view === s.view && pp.view === s.view && p.cam === s.cam && pp.cam === s.cam) {
      s.cam = s.cam === 'still' ? 'drift' : 'still'
      log(i, 'cam', s.cam, 'view/cam ซ้ำ 3 ช็อต')
    }
    if (s.pose && p?.pose === s.pose && s.pose !== 'stand' && s.pose !== 'sit') { delete s.pose; log(i, 'pose', '', 'ท่าซ้ำติดกัน') }
    if (s.fx?.length && pp?.fx && p?.fx) {
      const kept = s.fx.filter((f) => !(p.fx!.includes(f) && pp.fx!.includes(f)))
      if (kept.length !== s.fx.length) { s.fx = kept; log(i, 'fx', kept.join(), 'FX ซ้ำ 3 ช็อต') }
    }
  })
  return { plan: { ...plan, shots }, changes }
}
