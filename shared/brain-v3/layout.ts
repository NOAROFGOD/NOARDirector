// ตรวจและแก้ "การวางตำแหน่งบนจอ" ด้วยโค้ด 0 Neurons
// ใช้ตำแหน่งจริงของเอนจิน (public/engine/player.js + hud.js, เฟรม 1080×1920) ไม่ใช่ตัวเลขกะเอา
// หลักการ: ชนกันแล้ว "ย้าย/แปลงชนิด" ก่อน ลบเป็นทางสุดท้าย และไม่แตะบทพูด ไม่แต่งข้อความเอง
import type { Plan, PlanShot } from '../director'

export interface LayoutChange { n: number; field: string; to: string; rule: string }

export type Kind = 'bars' | 'timeline' | 'number' | 'card' | 'versus' | 'big' | 'stamp' | 'label' | 'date'
export const CAPTION_Y = 1435 // player.js: CAP_Y
export const FACE_ZONE: [number, number] = [560, 1150] // ภาพ close/face ใบหน้าอยู่แถบนี้
const GAP = 10
// ลำดับความสำคัญ (สูง → ต่ำ): ข้อมูลที่ต้องอ่านมาก่อนตัวตกแต่ง
const PRIORITY: Kind[] = ['bars', 'timeline', 'number', 'card', 'versus', 'big', 'stamp', 'label', 'date']
const PANELS: Kind[] = ['bars', 'timeline', 'number', 'card']
const HEAVY_HUD = ['warning', 'target', 'scan', 'rec', 'countdown']
const STRONG_OVER_TEXT = ['flash', 'shake', 'shockwave', 'blackout', 'suspense', 'impact', 'cinema', 'electric', 'fireedge']

/** คำอธิบายตำแหน่งบนจอสำหรับส่งให้โมเดลจัดองค์ประกอบ (ตรงกับเอนจินจริง) */
export const LAYOUT_GUIDE = `แผนที่จอ 1080×1920 (บนลงล่าง):
- y 130-200: แถบบนสุด (กรอบ REC/สแกนใช้มุมจอ)
- y 190-750: โซนข้อมูลบน — แผง card/bars/timeline/number, ป้าย versus, ข้อความใหญ่ big, ริบบิ้น label, ป้าย date และตราประทับ stamp อยู่โซนนี้ทั้งหมด ดังนั้น "หนึ่งช็อตเลือกได้ 1 อย่างหลัก" (ยกเว้น label + big ซ้อนกันได้ถ้าไม่มี date)
- y 560-1150: ใบหน้า/ตัวละคร (ภาพ close และ face เต็มโซนนี้ ห้ามมีข้อความใหญ่ทับ)
- y 1165: HUD ชั้นล่าง (เอนจินย้าย HUD ลงมาที่นี่เองเมื่อโซนบนถูกใช้)
- y 1435: คำบรรยาย (ห้ามมีอะไรอยู่แถวนี้)`

const rowsOf = (lines: string[]) => lines.reduce((a, l) => a + (l.length > 18 ? 2 : 1), 0)

export function boxes(s: PlanShot): { kind: Kind; y0: number; y1: number }[] {
  const out: { kind: Kind; y0: number; y1: number }[] = []
  if (s.bars) out.push({ kind: 'bars', y0: 190, y1: 190 + (s.bars.title ? 150 : 60) + s.bars.items.length * 118 + 30 })
  if (s.timeline) {
    const k = s.timeline.points.length, gap = Math.min(150, 480 / Math.max(1, k - 1))
    out.push({ kind: 'timeline', y0: 190, y1: 190 + (k - 1) * gap + 150 })
  }
  if (s.number) out.push({ kind: 'number', y0: 200, y1: 720 })
  if (s.card) out.push({ kind: 'card', y0: 190, y1: 190 + Math.min(560, (s.card.title ? 150 : 60) + rowsOf(s.card.lines) * 87 + 40) })
  if (s.versus) out.push({ kind: 'versus', y0: 200, y1: 470 })
  if (s.big) {
    const lines = s.big.split('|').length, cy = s.label ? 620 : 440
    out.push({ kind: 'big', y0: cy - 90, y1: cy + 90 + (lines - 1) * 140 })
  }
  if (s.stamp) out.push({ kind: 'stamp', y0: 340, y1: 800 })
  if (s.label) out.push({ kind: 'label', y0: 250, y1: 390 })
  if (s.date) { const cy = s.label ? 470 : 320; out.push({ kind: 'date', y0: cy - 60, y1: cy + 60 }) }
  return out.sort((a, b) => PRIORITY.indexOf(a.kind) - PRIORITY.indexOf(b.kind))
}

const hit = (a: { y0: number; y1: number }, b: { y0: number; y1: number }) => a.y0 < b.y1 + GAP && b.y0 < a.y1 + GAP

/** คู่ที่ชนกันในช็อตเดียว: [ตัวที่ชนะ, ตัวที่แพ้] */
export function collisions(s: PlanShot): [Kind, Kind][] {
  const bs = boxes(s), out: [Kind, Kind][] = []
  const kept: typeof bs = []
  for (const b of bs) {
    const rival = kept.find((k) => hit(k, b))
    if (rival) out.push([rival.kind, b.kind])
    else kept.push(b)
  }
  return out
}

const clipText = (t: string, n: number) => t.replace(/\|/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n)

function drop(s: PlanShot, k: Kind) { delete (s as unknown as Record<string, unknown>)[k] }

/** ชนกันแล้ว: แปลงชนิดให้ข้อความเดิมยังอยู่บนจอ (ย้ายไป HUD ชั้นล่าง) ก่อนจะลบ */
function demote(s: PlanShot, k: Kind): { field: string; to: string } {
  const text = k === 'big' ? s.big : k === 'stamp' ? s.stamp : k === 'label' ? s.label : k === 'date' ? s.date : ''
  if (k === 'date' && !s.label && s.date) { s.label = s.date; drop(s, 'date'); return { field: 'label', to: s.label } }
  const hudType = k === 'big' ? 'kinetic' : k === 'label' ? 'place' : k === 'stamp' ? 'tape' : ''
  if (text && hudType && !s.hud) {
    const t = clipText(text, 24)
    drop(s, k)
    s.hud = { type: hudType as 'kinetic' | 'place' | 'tape', text: t }
    return { field: 'hud', to: `${hudType}:${t}` }
  }
  drop(s, k)
  return { field: k, to: '' }
}

/** HUD ติดกัน (ชนิดเดียวกัน หรือชนิดหนักทั้งคู่): ย้ายตัวหลังไปช็อตถัดไปที่ว่างและข้อความยังมีที่มา ไม่ได้ก็เปลี่ยนเป็นชนิดเบา */
function spreadHud(shots: PlanShot[], log: (i: number, f: string, to: string, r: string) => void, userScript: boolean) {
  const sayHas = (s: PlanShot, t?: string) => !t || s.say.replace(/[\s|]/g, '').includes(t.replace(/\s/g, ''))
  for (let i = 1; i < shots.length; i++) {
    const p = shots[i - 1].hud, h = shots[i].hud
    if (!p || !h) continue
    const clash = p.type === h.type || (HEAVY_HUD.includes(p.type) && HEAVY_HUD.includes(h.type))
    if (!clash) continue
    const j = i + 1
    const next = shots[j]
    // ย้ายได้เมื่อช็อตถัดไปว่าง ไม่ทำให้ติดกับ HUD อื่น และข้อความ HUD (ถ้ามี) ยังเป็นคำที่อยู่ในบทของช็อตนั้น
    const free = !!next && !next.hud && !shots[j + 1]?.hud && (!h.text || sayHas(next, h.text))
    if (free) {
      next.hud = h
      delete shots[i].hud
      log(i, 'hud', '', `HUD ${h.type} ติดกัน ย้ายไปช็อต ${j + 1}`)
      log(j, 'hud', h.type, 'รับ HUD ที่ย้ายมาเพื่อกระจายจังหวะ')
    } else if (HEAVY_HUD.includes(h.type) && !h.text) {
      // เบาลง: ยังคงบอกอารมณ์ตึงเครียดแต่ไม่ซ้อนกรอบหนักสองช็อตติด
      shots[i].hud = { type: 'circle' }
      log(i, 'hud', 'circle', `HUD ${h.type} ติดกับ ${p.type} เปลี่ยนเป็นวงปากกาแทน`)
    } else {
      delete shots[i].hud
      log(i, 'hud', '', `HUD ${h.type} ติดกันและไม่มีช็อตว่างให้ย้าย`)
    }
  }
}

export function resolveLayout(plan: Plan, userScript = false): { plan: Plan; changes: LayoutChange[] } {
  const changes: LayoutChange[] = []
  const log = (i: number, field: string, to: string, rule: string) => changes.push({ n: i + 1, field, to, rule })
  const shots = plan.shots.map((s) => ({ ...s, ...(s.fx ? { fx: [...s.fx] } : {}) })) as PlanShot[]

  shots.forEach((s, i) => {
    // 1) ชนกันในโซนข้อมูลบน: ตัวที่สำคัญน้อยกว่าถูกแปลงไปเป็น HUD ชั้นล่าง (ถ้าเป็นข้อความ) ไม่ใช่หายไปเฉยๆ
    for (let guard = 0; guard < 6; guard++) {
      const c = collisions(s)
      if (!c.length) break
      const [win, lose] = c[0]
      const r = demote(s, lose)
      log(i, r.field, r.to, `${lose} ชนกับ ${win} ในโซนข้อมูลบน`)
    }
    const kinds = boxes(s).map((b) => b.kind)
    const hasPanel = kinds.some((k) => PANELS.includes(k))
    const faceBlocking = hasPanel || kinds.includes('big') || kinds.includes('versus')
    // 2) ข้อความ/แผงทับใบหน้าในภาพใกล้ → ถอยกล้องเป็น mid (ชนิดเดิมของ repairPlan ทำเฉพาะการ์ด)
    if (faceBlocking && (s.view === 'close' || s.view === 'face')) { s.view = 'mid'; log(i, 'view', 'mid', 'ข้อความ/แผงบนจอทับใบหน้าในภาพใกล้') }
    // 3) แผงข้อมูลต้องให้อ่านทัน: กล้องนิ่งหรือเลื่อนช้า
    if (hasPanel && s.cam !== 'still' && s.cam !== 'drift') { s.cam = 'still'; log(i, 'cam', 'still', 'แผงข้อมูลต้องใช้กล้องนิ่งให้อ่านทัน') }
    // 4) เอฟเฟกต์แรงทับข้อความ: เปลี่ยนเป็นขอบมืดนุ่มที่ยังเก็บอารมณ์ไว้ แทนการลบทิ้ง
    if (kinds.length && s.fx?.length) {
      const strong = s.fx.filter((f) => STRONG_OVER_TEXT.includes(f))
      if (strong.length || s.fx.includes('tilt')) {
        const rest = s.fx.filter((f) => !STRONG_OVER_TEXT.includes(f) && f !== 'tilt')
        s.fx = (rest.length ? rest : ['vignette']) as typeof s.fx
        log(i, 'fx', s.fx.join(), 'เอฟเฟกต์แรง/เบลอทับข้อความบนจอ')
      }
    }
  })

  // 5) HUD
  spreadHud(shots, log, userScript)
  // HUD ที่ต้องมีข้อความแต่ไม่มี (หลังแปลง/ย้าย) ไม่ควรค้างบนจอ
  shots.forEach((s, i) => {
    if (s.hud && ['quest', 'stat', 'profile', 'place', 'notify', 'kinetic', 'tape'].includes(s.hud.type) && !s.hud.text) { delete s.hud; log(i, 'hud', '', 'HUD ต้องมีข้อความแต่ไม่มี') }
  })

  return { plan: { ...plan, shots }, changes }
}

/** ตรวจหลังแก้: คืนข้อความปัญหาที่ยังเหลือ (ใช้บันทึกใน report ไม่ไปเรียก AI แก้เพิ่ม) */
export function checkLayout(plan: Plan): { issues: string[]; notes: string[] } {
  const issues: string[] = [], notes: string[] = []
  const heavy = (s: PlanShot) => boxes(s).some((b) => ['bars', 'timeline', 'number', 'card', 'versus', 'big'].includes(b.kind))
  plan.shots.forEach((s, i) => {
    for (const [w, l] of collisions(s)) issues.push(`ช็อต ${i + 1}: ${l} ชน ${w} ในโซนข้อมูลบน`)
    const ks = boxes(s).map((b) => b.kind)
    if ((s.view === 'close' || s.view === 'face') && ks.some((k) => PANELS.includes(k) || k === 'big')) issues.push(`ช็อต ${i + 1}: ข้อความ/แผงทับใบหน้า (view ${s.view})`)
    if (s.hud && s.hud.text && s.hud.text.length > 24) issues.push(`ช็อต ${i + 1}: ข้อความ HUD ยาวเกิน 24 ตัวอักษร`)
  })
  let run = 0
  plan.shots.forEach((s, i) => {
    run = heavy(s) ? run + 1 : 0
    if (run === 3) notes.push(`ช็อต ${i - 1}-${i + 1}: มีข้อความ/แผงหนักติดกัน 3 ช็อต คนดูอ่านไม่ทัน`)
  })
  const over = plan.shots.filter((s) => boxes(s).length).length
  if (over > Math.ceil(plan.shots.length * 0.55)) notes.push(`ชั้นข้อความ/แผงอยู่ ${over}/${plan.shots.length} ช็อต หนาแน่นเกินไป`)
  return { issues, notes }
}
