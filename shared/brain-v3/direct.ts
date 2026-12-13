// เอาการ์ดความรู้ไปใช้กับภาพจริง: (1) สร้างคำแนะนำรายช็อตให้โมเดลจัดภาพ
// (2) เติมช่องที่โมเดลไม่ได้เลือกหรือเลือกเป็นค่ากลางๆ (3) แก้ข้อผิดพลาดภาพด้วยโค้ด
// ไม่แตะบทพูดเด็ดขาด
import { CAMS, HELDS, HUDS, MOODS, POSES, SHOT_FX, TRANSITIONS, VIEWS, type Plan, type PlanShot } from '../director'
import { ENGINE_MODELS } from '../engine-catalog'
import { matchCues, type CraftCard } from './retrieve.js'

const PRIORITY = ['emo', 'prop', 'psy', 'rel', 'fx', 'cam', 'hud', 'dlg']
const ALLOWED: Record<string, readonly string[]> = { mood: MOODS, pose: POSES, view: VIEWS, cam: CAMS, fx: SHOT_FX, hud: HUDS, hold: HELDS, trans: TRANSITIONS }
const TEXT_FREE_HUD = ['warning', 'target', 'scan', 'rec', 'circle'] // HUD ชนิดอื่นต้องมีข้อความ/ตัวเลข ห้ามให้โค้ดแต่งเอง
const TONE_FX = ['warm', 'cold', 'night', 'dark', 'memory', 'goldedge'] as const
const STRONG_FX: readonly string[] = ['impact', 'shockwave', 'blackout', 'suspense', 'heartbeat', 'electric', 'fireedge', 'frost', 'flash', 'shake', 'alert']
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
  const maxHud = Math.min(14, Math.ceil(shots.length * 0.5)) // เพดานรวมเท่านั้น: จังหวะ/ความชนไปแก้ที่ resolveLayout (ย้ายก่อนลบ)
  const maxTilt = Math.max(1, Math.ceil(shots.length / 6))
  const maxStrong = Math.max(2, Math.ceil(shots.length / 6))
  let huds = 0, tilts = 0, strong = 0
  const isNightBg = (bg: unknown) => /_night$|night/.test(String(bg ?? ''))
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
      // HUD ไม่ทับการ์ดแล้ว: เอนจินย้าย HUD ลงชั้นล่าง (y≈1165) เองเมื่อโซนบนถูกใช้
    }
    if (s.hud && huds >= maxHud) { delete s.hud; log(i, 'hud', '', 'HUD เกินเพดานรวมของเรื่อง') }
    if (s.hud) huds++
    if (pp && p.view === s.view && pp.view === s.view && p.cam === s.cam && pp.cam === s.cam) {
      s.cam = s.cam === 'still' ? 'drift' : 'still'
      log(i, 'cam', s.cam, 'view/cam ซ้ำ 3 ช็อต')
    }
    if (s.pose && p?.pose === s.pose && s.pose !== 'stand' && s.pose !== 'sit') { delete s.pose; log(i, 'pose', '', 'ท่าซ้ำติดกัน') }
    // ── สุขอนามัยของเอฟเฟกต์: กันภาพเบลอ/มืดซ้อน/อ่านไม่ออก ──
    if (s.fx?.length) {
      let fx = [...new Set(s.fx)]
      const drop = (f: string, why: string) => { if (fx.includes(f as never)) { fx = fx.filter((x) => x !== f); log(i, 'fx', fx.join(), why) } }
      if (s.card || s.hud) drop('tilt', 'เบลอขอบบน/ล่างทับการ์ดหรือ HUD อ่านยาก')
      if (s.card) for (const f of ['impact', 'shockwave', 'suspense', 'blackout', 'flash', 'shake', 'cinema']) drop(f, 'เอฟเฟกต์แรงทับการ์ดข้อมูล')
      if (fx.includes('tilt' as never)) {
        if (tilts >= maxTilt || p?.fx?.includes('tilt' as never)) drop('tilt', 'tilt มากหรือติดกัน ภาพเบลอทั้งเรื่อง')
        else tilts++
      }
      if (fx.includes('night' as never) && (isNightBg(s.bg) || fx.includes('dark' as never))) drop('night', 'โทนมืดซ้อนกัน')
      if (fx.includes('warm' as never) && fx.includes('cold' as never)) drop('cold', 'โทนอุ่นและเย็นขัดกัน')
      if (fx.includes('dark' as never) && fx.includes('suspense' as never)) drop('dark', 'มืดซ้อนความระทึก')
      const hardFx = fx.filter((f) => STRONG_FX.includes(f))
      if (hardFx.length) {
        if (strong >= maxStrong || STRONG_FX.some((f) => p?.fx?.includes(f as never))) for (const f of hardFx) drop(f, 'เอฟเฟกต์แรงมากหรือติดกัน')
        else strong++
      }
      if (fx.length > 2) { fx = fx.slice(0, 2); log(i, 'fx', fx.join(), 'FX ต่อช็อตเกิน 2') }
      s.fx = fx as typeof s.fx
      if (!s.fx.length) delete s.fx
    }
    if (s.fx?.length && pp?.fx && p?.fx) {
      const kept = s.fx.filter((f) => (TONE_FX as readonly string[]).includes(f) || !(p.fx!.includes(f) && pp.fx!.includes(f))) // โทนสีประจำฉากต้องต่อเนื่องได้
      if (kept.length !== s.fx.length) { s.fx = kept; log(i, 'fx', kept.join(), 'FX ซ้ำ 3 ช็อต') }
    }
  })
  return { plan: { ...plan, shots }, changes }
}

// ──────────────────────────────────────────────────────────────────────────────
// Cinematic Polish: ยกระดับ กล้อง/แสง-สี/เอฟเฟกต์/HUD/ทรานซิชัน ด้วยกติกาที่ตรวจสอบได้ (ไม่แตะบทพูด ไม่แต่งข้อเท็จจริง)
// ข้อความ HUD ใช้เฉพาะที่มีที่มาในแผน: ชื่อฉาก, ชื่อตัวละคร, ป้ายกลางๆ ที่ไม่ใช่ข้อเท็จจริง (เช่น "ข้อความใหม่")
// ──────────────────────────────────────────────────────────────────────────────
const EMOTIVE = ['shock', 'worry', 'sly', 'angry', 'shout', 'cry', 'wonder']
const GRADE_WORDS: [RegExp, (typeof TONE_FX)[number]][] = [
  [/ความทรงจำ|อดีต|ย้อน|ซีเปีย|เมื่อก่อน/, 'memory'],
  [/อบอุ่น|อุ่น|ทอง|เหลืองนวล|ส้ม|เช้า|แดดอ่อน|พระอาทิตย์|สดใส|นุ่มนวล/, 'warm'],
  [/เย็น|น้ำเงิน|ฟ้าเทา|เหงา|เศร้า|ว้าเหว่|หนาว|เย็นชา|ซีด/, 'cold'],
  [/มืด|ดึก|กลางคืน|ลึกลับ|น่ากลัว|ระทึก|เงาทึบ/, 'dark'],
]
const MOOD_GRADE: Record<string, (typeof TONE_FX)[number]> = { happy: 'warm', smile: 'warm', wonder: 'warm', serene: 'warm', sad: 'cold', cry: 'cold', tired: 'cold', worry: 'cold' }

export function polishPlan(plan: Plan): { plan: Plan; changes: Change[] } {
  const changes: Change[] = []
  const log = (i: number, field: string, to: string, rule: string) => changes.push({ n: i + 1, field, to, rule })
  const n = plan.shots.length
  const shots = plan.shots.map((s) => ({ ...s, items: [...s.items], ...(s.fx ? { fx: [...s.fx] } : {}) })) as PlanShot[]
  if (n < 3) return { plan, changes }
  const sceneStart = (i: number) => i > 0 && (shots[i].scene !== shots[i - 1].scene || shots[i].bg !== shots[i - 1].bg)
  const hasTone = (s: PlanShot) => !!s.fx?.some((f) => (TONE_FX as readonly string[]).includes(f))
  const addFx = (i: number, f: string, rule: string) => {
    const s = shots[i]
    if ((s.fx?.length ?? 0) >= 2 || s.fx?.includes(f as never) || !(SHOT_FX as readonly string[]).includes(f)) return false
    s.fx = [...(s.fx ?? []), f as (typeof SHOT_FX)[number]]
    log(i, 'fx', f, rule)
    return true
  }

  // 1) กล้องที่มีเหตุผล: แทนค่า drift (ค่ากลาง) ด้วยการเคลื่อนที่ตามหน้าที่ของช็อต
  let side = 0
  shots.forEach((s, i) => {
    if (s.card) return
    const prev = shots[i - 1]
    if (s.cam === 'drift') {
      let cam: PlanShot['cam'] | '' = ''
      if (i === 0) cam = 'push' // ฮุก: ดึงเข้าหาเรื่อง
      else if (i === n - 1) cam = 'pull' // ปิดเรื่อง: ถอยให้เห็นภาพรวม
      else if (EMOTIVE.includes(s.mood)) cam = 'push'
      else if (sceneStart(i)) cam = 'pull' // เผยฉากใหม่
      else cam = side++ % 2 ? 'right' : 'left'
      if (cam === prev?.cam) cam = cam === 'push' ? 'left' : cam === 'pull' ? 'right' : 'push'
      s.cam = cam as PlanShot['cam']
      log(i, 'cam', cam, 'กล้องเคลื่อนตามหน้าที่ช็อต')
    }
    // กล้องนิ่งใช้เฉพาะการ์ด/จังหวะหยุดคิด; ช็อต action ต้องมี movement ที่ renderer รองรับ
    if (s.cam === 'still' && !s.card && !s.hud) {
      const say = s.say ?? ''
      let cam: PlanShot['cam'] | '' = ''
      if (/เงย|มองขึ้น|ท้องฟ้า|บิน|ยอด|ด้านบน/.test(say)) cam = 'up'
      else if (/ตก|หล่น|ทรุด|พื้น|ดิ่ง|ลงมา/.test(say)) cam = 'down'
      else if (/ชน|ระเบิด|กระแทก|สะดุ้ง|ผงะ/.test(say) && ['shock', 'angry', 'shout'].includes(s.mood)) cam = 'shake'
      else if (['shock', 'worry', 'angry', 'shout', 'sly'].includes(s.mood)) cam = 'push'
      else if (i === n - 1 || sceneStart(i)) cam = 'pull'
      else if (/เดิน|วิ่ง|หนี|ไล่|ขับ|ผ่าน|หัน/.test(say)) cam = side++ % 2 ? 'right' : 'left'
      else cam = side++ % 2 ? 'push' : 'pull'
      if (cam && cam !== prev?.cam) { s.cam = cam; log(i, 'cam', cam, 'เปลี่ยน still เป็น camera move ตามเหตุการณ์') }
    }
    // มุมภาพ: ฮุกใกล้ตัว, ต้นฉากใหม่กว้างเพื่อปูพื้น, จุดอารมณ์พีคใกล้
    if (i === 0 && s.view === 'mid' && s.items.length) { s.view = 'close'; log(i, 'view', 'close', 'ฮุกใช้ภาพใกล้ดึงสายตา') }
    else if (sceneStart(i) && s.view === 'mid') { s.view = 'wide'; log(i, 'view', 'wide', 'ต้นฉากใหม่ปูพื้นด้วยภาพกว้าง') }
    else if (s.view === 'mid' && ['shock', 'angry', 'shout', 'cry'].includes(s.mood)) { s.view = 'close'; log(i, 'view', 'close', 'จุดอารมณ์แรงใช้ภาพใกล้') }
    if (i >= 2 && shots[i - 1].view === s.view && shots[i - 2].view === s.view && !shots[i - 1].card) {
      const next: Record<string, PlanShot['view']> = { wide: 'mid', mid: 'close', close: 'mid', face: 'close' }
      s.view = next[s.view]
      log(i, 'view', s.view, 'มุมภาพซ้ำ 3 ช็อต สลับจังหวะ')
    }
  })

  // 2) แสง/สี: ให้โทนสีคงที่ต่อฉาก อ่านจาก lighting/atmosphere ที่ AI เขียนก่อน แล้วค่อยใช้อารมณ์
  const scenes: number[][] = []
  shots.forEach((s, i) => { if (!scenes.length || sceneStart(i)) scenes.push([i]); else scenes[scenes.length - 1].push(i) })
  const toneWord = `${plan.tone ?? ''}`
  const toneGrade = /ลึกลับ|ระทึก|สยอง|น่ากลัว|ดาร์ก/.test(toneWord) ? 'dark' : /ดราม่า|เศร้า|เหงา|เสียใจ/.test(toneWord) ? 'cold' : /ตลก|สนุก|น่ารัก|ฮา|อบอุ่น|สดใส|ฟีลกู๊ด/.test(toneWord) ? 'warm' : ''
  // โทนสีมีไว้สร้างความต่างระหว่างฉาก: ไม่ย้อมสีเดียวทั้งเรื่อง จำกัดไม่เกินครึ่งหนึ่งของช็อต และเรียงตามความมั่นใจ
  const cands: { idx: number[]; grade: string; score: number }[] = []
  for (const idx of scenes) {
    const votes = new Map<string, number>()
    if (toneGrade) votes.set(toneGrade, 1) // โทนเรื่องเป็นเสียงถ่วงเบาๆ
    for (const i of idx) {
      const s = shots[i]
      const txt = `${s.lighting ?? ''} ${s.atmosphere ?? ''}`
      const light = GRADE_WORDS.find(([re]) => re.test(txt))?.[1]
      const mood = MOOD_GRADE[s.mood]
      if (light) votes.set(light, (votes.get(light) ?? 0) + 2)
      if (mood) votes.set(mood, (votes.get(mood) ?? 0) + 1)
    }
    const [grade, score] = [...votes.entries()].sort((a, b) => b[1] - a[1])[0] ?? ['', 0]
    if (!grade || score < 2) continue
    if (grade === toneGrade && score < 3) continue // เป็นโทนพื้นฐานของเรื่องอยู่แล้ว ไม่ต้องย้อมซ้ำ
    cands.push({ idx, grade, score })
  }
  let toneShots = shots.filter(hasTone).length
  const toneCap = Math.ceil(n * 0.5)
  for (const c of cands.sort((a, b) => b.score - a.score)) {
    const free = c.idx.filter((i) => !shots[i].card && !hasTone(shots[i]) && !(/night/.test(String(shots[i].bg)) && (c.grade === 'dark' || c.grade === 'night')))
    if (!free.length || toneShots + free.length > toneCap) continue
    for (const i of free) if (addFx(i, c.grade, `โทนสีฉาก: ${c.grade}`)) toneShots++
  }

  // 2.5) แปลง lighting note เป็น light intensity ที่ renderer ใช้จริง (player.js -> lightShafts)
  shots.forEach((s, i) => {
    if (typeof s.light === 'number' && s.light > 0) return
    const note = `${s.lighting ?? ''} ${s.atmosphere ?? ''}`
    if (/แสงย้อน|ลำแสง|แสงลอด|ฝุ่นในแสง|แสงศักดิ์สิทธิ์|god.?ray/i.test(note)) {
      s.light = /ศักดิ์สิทธิ์|สวรรค์|ปาฏิหาริย์/.test(note) ? 0.85 : 0.55
      log(i, 'light', String(s.light), 'ส่งค่าความเข้มลำแสงให้ renderer')
    }
  })

  // 3) HUD: ใช้เฉพาะข้อมูลที่อ่านจากบทได้ ไม่ยัดป้ายชื่อฉากที่ไม่ได้พูด
  const target = Math.min(8, Math.ceil(n * 0.28))
  let huds = shots.filter((s) => s.hud).length
  const names = new Map((plan.characters ?? []).map((c) => [c.model, c.name]))
  const introduced = new Set<string>()
  const near = (i: number) => !!(shots[i - 1]?.hud || shots[i + 1]?.hud) // ห้ามติดกัน (เว้น 1 ช็อตก็พอ)
  const pick = (s: PlanShot, i: number): PlanShot['hud'] | undefined => {
    const say = s.say ?? ''
    if (i === 0) return { type: 'rec' }
    const person = s.items.find((m) => names.get(m) && !introduced.has(m) && say.includes(names.get(m)!))
    if (person && names.get(person)!.length <= 24) return { type: 'profile', text: names.get(person)! }
    if (/นับถอยหลัง|เหลือเวลา|อีกไม่กี่(วินาที|นาที)|ทันที|จับเวลา/.test(say)) return { type: 'countdown' }
    if (/ข้อความ|แจ้งเตือน/.test(say)) return { type: 'notify', text: say.includes('ข้อความ') ? 'ข้อความ' : 'แจ้งเตือน' }
    if (/โทร|สายเรียกเข้า/.test(say)) return { type: 'notify', text: say.includes('โทร') ? 'โทร' : 'สายเรียกเข้า' }
    if (['shock', 'angry', 'shout'].includes(s.mood)) return { type: 'warning' }
    if (s.mood === 'sly' || /แอบ|ลับๆ|ซ่อน|จับได้|สงสัย/.test(say)) return { type: 'target' }
    if (/วิเคราะห์|ตรวจ|สแกน|ค้นหา|พบว่า|หลักฐาน|ข้อมูล/.test(say)) return { type: 'scan' }
    return undefined
  }
  shots.forEach((s, i) => {
    if (huds >= target || s.hud || s.card || near(i)) return
    const h = pick(s, i)
    if (!h) return
    if (h.type === 'profile') for (const m of s.items) if (names.get(m) === h.text) introduced.add(m)
    s.hud = h
    huds++
    log(i, 'hud', h.type, 'HUD ช่วยเล่าเรื่อง')
  })

  // 4) บรรยากาศ: อารมณ์พีคได้เอฟเฟกต์เฉพาะจุด (จำกัดจำนวน ไม่ติดกัน) ช็อตสงบในห้องได้ฝุ่นละอองแทนเบลอ
  let accents = 0
  const maxAccent = Math.max(2, Math.ceil(n / 8))
  shots.forEach((s, i) => {
    if (s.card || s.fx?.some((f) => STRONG_FX.includes(f)) || shots[i - 1]?.fx?.some((f) => STRONG_FX.includes(f))) return
    if (accents >= maxAccent) return
    if (!s.fx?.length && shots.filter((x) => x.fx?.length).length >= Math.floor(n * 0.62)) return // ไม่ให้เอฟเฟกต์ท่วมจอ
    const rule = s.mood === 'shock' ? 'impact' : s.mood === 'worry' ? 'heartbeat' : ['happy', 'wonder'].includes(s.mood) && i > n * 0.6 ? 'sparkle' : ''
    if (rule && addFx(i, rule, `ย้ำอารมณ์ ${s.mood}`)) accents++
  })

  // 5) ทรานซิชันต้นฉากใหม่: เลือกตามความหมายของบท สลับชนิดไม่ซ้ำกัน
  let transLeft = Math.max(2, Math.ceil(n / 4)) - shots.filter((s) => s.trans).length
  const rot: PlanShot['trans'][] = ['slide', 'wipe', 'iris', 'fade']
  let r = 0, lastTrans = ''
  shots.forEach((s, i) => {
    if (!sceneStart(i) || s.trans || transLeft <= 0) { if (s.trans) lastTrans = s.trans as string; return }
    const say = s.say ?? ''
    let t: PlanShot['trans'] = rot[r++ % rot.length]
    if (/ผ่านไป|วันต่อมา|คืนนั้น|เช้าวันใหม่|ต่อมา/.test(say)) t = 'black'
    else if (/ความทรงจำ|เมื่อก่อน|ย้อนกลับ/.test(say)) t = 'white'
    else if (/มือถือ|ออนไลน์|แอป|หน้าจอ/.test(say) || s.hold === 'phone') t = 'glitch'
    else if (['shock', 'shout'].includes(s.mood)) t = 'zoom'
    if (t === lastTrans) t = rot[r++ % rot.length]
    s.trans = t
    lastTrans = t as string
    transLeft--
    log(i, 'trans', String(t), 'ทรานซิชันต้นฉากใหม่')
  })

  return { plan: { ...plan, shots }, changes }
}

/** จำกัด FX แบบ hard cap และเก็บเอฟเฟกต์ที่มีความหมายต่อเหตุการณ์ไว้ก่อน */
export function capFx<T extends { shots: { fx?: string[]; mood?: string; say?: string; card?: unknown; hud?: unknown }[] }>(plan: T): T {
  const shots = plan.shots.map((s) => ({ ...s, ...(s.fx ? { fx: [...new Set(s.fx)] } : {}) }))
  const maxShots = Math.ceil(shots.length * 0.45)
  const strong = new Set(['impact', 'shockwave', 'blackout', 'suspense', 'heartbeat', 'electric', 'fireedge', 'frost', 'flash', 'shake', 'alert'])
  const environmental = new Set(['rain', 'storm', 'snow', 'ash', 'smoke', 'embers', 'dust', 'motes', 'fireflies', 'bubbles', 'leaves', 'petals', 'stars', 'rays'])
  const score = (s: typeof shots[number], i: number) => {
    const fx = s.fx ?? []
    let v = 0
    if (fx.some((f) => strong.has(f))) v += 5
    if (s.mood && ['shock', 'angry', 'shout', 'cry', 'worry'].includes(s.mood)) v += 2
    if (/พีค|ระเบิด|ตกใจ|จับได้|ความจริง|หักมุม|หนี/.test(s.say ?? '')) v += 2
    if (fx.some((f) => environmental.has(f))) v += 1
    if (s.card || s.hud) v -= 3
    if (i === 0 || i === shots.length - 1) v += 1
    return v
  }
  const active = shots.map((s, i) => ({ s, i })).filter(({ s }) => !!s.fx?.length)
  if (active.length > maxShots) {
    const remove = active.sort((a, b) => score(a.s, a.i) - score(b.s, b.i) || b.i - a.i).slice(0, active.length - maxShots)
    for (const { s } of remove) delete s.fx
  }
  // โดยปกติหนึ่ง FX ต่อช็อต; สองได้เฉพาะช็อตพีคที่ไม่มีการ์ด/HUD
  for (let i = 0; i < shots.length; i++) {
    const s = shots[i]
    if ((s.fx?.length ?? 0) > 1 && (s.card || s.hud || !['shock', 'angry', 'shout'].includes(s.mood ?? ''))) s.fx = s.fx!.slice(0, 1)
    if (s.fx && !s.fx.length) delete s.fx
  }
  return { ...plan, shots }
}
