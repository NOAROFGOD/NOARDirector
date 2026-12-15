// ผู้กำกับด้วยโค้ดสำหรับ pipeline เวกเตอร์ (0 Neurons ไม่แตะบทพูด ไม่เรียก AI เพิ่ม)
// shared/skill/direction.ts เดิมทำงานกับ Plan (view/cam push/pull/trans/card) ซึ่ง pipeline เวกเตอร์ไม่ได้ใช้
// ไฟล์นี้แปลงกฎเดียวกัน (สัดส่วน push, ห้ามซ้ำ 3 ช็อต, shake เฉพาะจุดพีค, ปิดด้วยการถอย) ให้ใช้กับกล้องของตัวเล่นเวกเตอร์
// in=push เข้า, close=push ดูรายละเอียด, out=pull ถอย, left/right/up/down=เลื่อนตาม, shake=กระแทก, still=นิ่งให้อ่านทัน
import type { Grammar } from './skill/direction'
import type { VectorPlan, VectorShot } from './vector-scenes'

export interface VChange { n: number; field: string; to: string; rule: string }

const PUSH = new Set(['in', 'close'])
const LATERAL = new Set(['left', 'right'])
// คำในบทที่บอกว่าเป็นจุดอารมณ์/หักมุม ใช้เลือกช็อตที่ "ควรได้ push" และ "ควรได้ label"
const BEAT = /[?!？！]|แต่|จู่ๆ|ทันที|เกือบ|หักมุม|ความจริง|ไม่คิดว่า|แล้ว(?:ก็)?พบ|หัวใจ|กลัว|ตกใจ|เงียบ|สุดท้าย/

/** ของ (p#) หรือ a# รุ่นเก่าที่มีแต่สี่เหลี่ยม/เส้น (เช่น หนังสือพิมพ์) ไม่ใช่ตัวละคร — ต้องตรงกับ load() ใน public/engine/vector-player.js */
export const isPropArt = (id: string, svg = '') => id.startsWith('p') || !/<(path|circle|ellipse)\b/.test(svg)
/** HUD ที่เป็นแค่สี่เหลี่ยมเปล่าชิ้นเดียว ไม่มีข้อมูลอะไร */
export const isBlankHud = (svg = '') => {
  const shapes = svg.replace(/<defs>[\s\S]*?<\/defs>/g, '').match(/<(path|circle|ellipse|rect|polygon|polyline|line)\b/g) ?? []
  return shapes.length === 1 && shapes[0] === '<rect'
}
const squash = (s: string) => s.replace(/[\s.…!?|“”"']/g, '')

/** คำแนะนำภาษากล้องในคำของตัวเล่นเวกเตอร์ ใส่ท้าย prompt ของ DeepSeek (สั้น ประหยัด token) */
export function vectorGrammarGuide(g: Grammar, total: number, skillText = '') {
  const pct = Math.round(g.pushMax * 100)
  return [
    `CAMERA GRAMMAR · ${g.name}`,
    `cam: in/close = push (together at most ~${pct}% of shots, never back-to-back, follow with out). out = pull back. ${g.lateralFree ? 'left/right may chain to follow evidence/steps.' : 'left/right sparingly.'} shake = one impact moment only (max ${Math.max(1, Math.ceil(total / 8))}). still = hold while text must be read.`,
    `Arc (Thai): hook=${g.arc.hook} | build=${g.arc.build} | peak=${g.arc.peak} | close=${g.arc.close}`,
    skillText ? `\nPRODUCTION SKILL REFERENCES\n${skillText}` : '',
  ].filter(Boolean).join('\n')
}

/** รวม SVG ที่เนื้อหาเหมือนกันเป็น id เดียว (DeepSeek มักวาด hud/fx ซ้ำทุกช็อต) */
export function dedupeArt(vector: VectorPlan) {
  const byContent = new Map<string, string>()
  const map = new Map<string, string>()
  const art: Record<string, string> = {}
  for (const [id, svg] of Object.entries(vector.art)) {
    const key = id.replace(/\d+$/, '') + svg // รวมเฉพาะประเภทเดียวกัน (พื้นหลังห้ามกลายเป็นตัวละคร)
    const first = byContent.get(key)
    if (first) map.set(id, first)
    else { byContent.set(key, id); art[id] = svg }
  }
  const re = (id?: string) => (id && map.get(id)) || id
  const shots = vector.shots.map((s) => ({ ...s, bg: re(s.bg)!, actors: s.actors.map((a) => re(a)!), fx: re(s.fx), hud: re(s.hud) }))
  return { vector: { art, shots } as VectorPlan, merged: map.size }
}

export function directVector(input: VectorPlan, g: Grammar, lines: string[]) {
  const dd = dedupeArt(input)
  const shots: VectorShot[] = dd.vector.shots.map((s) => ({ ...s }))
  const art = dd.vector.art
  const n = shots.length
  const changes: VChange[] = []
  const notes: string[] = []
  const log = (i: number, field: string, to: string, rule: string) => changes.push({ n: i + 1, field, to, rule: `vector:${g.id}:${rule}` })
  const beat = (i: number) => (BEAT.test(lines[i] ?? '') ? 1 : 0)
  const peakFrom = Math.round(n * 0.62), peakTo = Math.round(n * 0.8)
  const inPeak = (i: number) => i + 1 >= peakFrom && i + 1 <= peakTo
  const lateral = (i: number) => (shots[i - 1]?.cam === 'left' ? 'right' : 'left')
  const setCam = (i: number, cam: string, rule: string) => { if (shots[i].cam !== cam) { shots[i].cam = cam; log(i, 'cam', cam, rule) } }
  // ช็อตที่ปล่อยจาก push: ถอย (out) แล้วสลับเป็นเลื่อนข้าง/นิ่ง ไม่ให้ out ซ้ำทุกครั้ง (ภาษากล้อง "มีไปมีกลับ")
  const release = (i: number) => (shots[i - 2]?.cam === 'out' || shots[i - 1]?.cam === 'out' ? (g.lateralFree ? lateral(i) : 'still') : 'out')

  if (!n) return { vector: dd.vector, changes, notes, merged: dd.merged }
  if (dd.merged) log(0, 'art', `merged ${dd.merged}`, 'รวม SVG ที่เหมือนกัน')

  // ① shake: เฉพาะจุดพีค และไม่เกินโควตา
  const shakeCap = Math.max(1, Math.ceil(n / 8))
  let shakes = 0
  shots.forEach((s, i) => { if (s.cam === 'shake' && (!inPeak(i) || ++shakes > shakeCap)) setCam(i, 'still', 'shake เฉพาะจุดพีค') })

  // ② push ห้ามติดกัน (in/close นับเป็น push ทั้งคู่)
  for (let i = 1; i < n; i++) if (PUSH.has(shots[i].cam) && PUSH.has(shots[i - 1].cam)) setCam(i, release(i), 'push ต้องมีถอย ห้ามเข้าติดกัน')

  // ③ push รวมไม่เกินสัดส่วนของไวยากรณ์ เก็บช็อตที่เป็นจุดอารมณ์/พีคไว้
  const pushCap = Math.max(1, Math.ceil(n * g.pushMax))
  const pushIdx = () => shots.map((s, i) => (PUSH.has(s.cam) ? i : -1)).filter((i) => i >= 0)
  while (pushIdx().length > pushCap) {
    const i = pushIdx().sort((a, b) => beat(a) + Number(inPeak(a)) - (beat(b) + Number(inPeak(b))) || a - b)[0]
    setCam(i, i > 0 && g.lateralFree ? lateral(i) : 'still', 'push เกินสัดส่วนของไวยากรณ์นี้')
  }

  // ④ ต้องมี push อย่างน้อย 1 จุดในช่วงพีค (เลือกช็อตที่เป็นจุดอารมณ์ที่สุด)
  if (n >= 6 && !shots.some((s, i) => inPeak(i) && PUSH.has(s.cam))) {
    const cand = shots.map((_, i) => i).filter((i) => inPeak(i) && i > 0 && !PUSH.has(shots[i - 1].cam) && !PUSH.has(shots[i + 1]?.cam ?? ''))
    const i = cand.sort((a, b) => beat(b) - beat(a) || a - b)[0]
    if (i !== undefined) setCam(i, 'close', 'จุดพีคต้องมี push เข้าหาจุดสำคัญ')
  }

  // ⑤ กล้องเดิมซ้ำ 3 ช็อต (still ซ้ำได้เฉพาะตอนต้องอ่าน แต่ไม่เกิน 4 ช็อต)
  for (let i = 2; i < n; i++) {
    const [a, b, c] = [shots[i - 2].cam, shots[i - 1].cam, shots[i].cam]
    if (a === b && b === c && c !== 'still' && !(g.lateralFree && LATERAL.has(c))) setCam(i, PUSH.has(c) ? 'out' : LATERAL.has(c) ? (c === 'left' ? 'right' : 'left') : 'still', 'กล้องเดิมซ้ำ 3 ช็อต')
  }
  for (let i = 4; i < n; i++) if ([1, 2, 3, 4].every((k) => shots[i - k].cam === 'still') && shots[i].cam === 'still') setCam(i, g.lateralFree ? lateral(i) : 'in', 'still ติดกันยาวเกินไป')

  // ⑥ ปิดเรื่อง: ถอยให้เห็นภาพรวม (ไม่จบด้วย push)
  if (n > 1 && PUSH.has(shots[n - 1].cam)) setCam(n - 1, 'out', 'ปิดเรื่องด้วยการถอย')
  // ช็อตแรก: ฮุกต้องอ่านทัน ไม่เปิดด้วย shake/close
  if (shots[0].cam === 'shake' || shots[0].cam === 'close') setCam(0, 'in', 'ฮุกไม่เปิดด้วยกล้องแรง')

  // ⑦ก ตัดกล่อง HUD เปล่า และ label ที่แค่ซ้ำคำบรรยายด้านล่าง (ช็อตแรกเก็บไว้เป็นป้ายเปิดเรื่อง)
  shots.forEach((s, i) => {
    if (s.hud && isBlankHud(art[s.hud])) { delete s.hud; log(i, 'hud', '', 'ตัดกล่องเปล่า') }
    if (i > 0 && s.label && squash(lines[i] ?? '').includes(squash(s.label))) { delete s.label; log(i, 'label', '', 'label ซ้ำคำบรรยาย') }
  })

  // ⑦ label: เป็นจุดเน้น ไม่ใช่ซ้ำคำบรรยายทุกช็อต (ไม่เกิน ~45% และไม่ติดกัน)
  const labelCap = Math.max(1, Math.ceil(n * 0.45))
  const withLabel = shots.map((s, i) => (s.label ? i : -1)).filter((i) => i >= 0)
  if (withLabel.length > labelCap || withLabel.some((i) => shots[i + 1]?.label)) {
    const score = (i: number) => (i === 0 ? 2 : 0) + (i === n - 1 ? 1 : 0) + (inPeak(i) ? 2 : 0) + beat(i) * 2 + (/\d/.test(shots[i].label ?? '') ? 1 : 0)
    const keep = new Set<number>()
    for (const i of [...withLabel].sort((a, b) => score(b) - score(a) || a - b)) {
      if (keep.size >= labelCap) break
      if (keep.has(i - 1) || keep.has(i + 1)) continue
      keep.add(i)
    }
    withLabel.forEach((i) => { if (!keep.has(i)) { delete shots[i].label; log(i, 'label', '', 'label เฉพาะจุดเน้น') } })
  }

  // ⑦ข ท่าซ้ำ: ตัวละครคนเดิมในท่าเดิมติดกันเกิน 2 ช็อต → สลับไปท่าอื่นของตัวละครเดียวกัน (a1 → a11/a12/a13) ภาพจะไม่ดูเป็นสไลด์เดิมซ้ำ
  const family = (id: string) => /^a(\d)\d?$/.exec(id)?.[1]
  const variantsOf = (fam: string) => Object.keys(art).filter((k) => new RegExp(`^a${fam}\\d?$`).test(k) && !isPropArt(k, art[k]))
  shots.forEach((s, i) => {
    if (i < 2) return
    s.actors = s.actors.map((id) => {
      const fam = family(id)
      if (!fam || !art[id] || isPropArt(id, art[id])) return id
      if (!(shots[i - 1].actors.includes(id) && shots[i - 2].actors.includes(id))) return id
      const recent = [...shots[i - 1].actors, ...shots[i - 2].actors, ...s.actors.filter((x) => x !== id)]
      const alt = variantsOf(fam).filter((v) => v !== id && !recent.includes(v))[0]
      if (!alt) return id
      log(i, 'actors', `${id}→${alt}`, 'ท่าเดิมซ้ำเกิน 2 ช็อต สลับท่า')
      return alt
    })
  })

  // ⑦ค การ์ดที่แค่ซ้ำคำบรรยาย (เช่น bubble ที่เป็นแค่ชื่อตัวละคร) ไม่มีข้อมูลเพิ่ม ตัดทิ้ง; chip บอกสถานที่เก็บไว้เฉพาะช็อตแรกของฉาก
  shots.forEach((s, i) => {
    const c = s.card
    if (!c || c.type === 'end_card') return
    const echo = squash(c.title).length >= 2 && squash(lines[i] ?? '').includes(squash(c.title)) && (c.type === 'bubble' || !c.items?.length) // bubble ตัวเล่นแสดงแค่ title จึงไม่ดู items
    const newPlace = i === 0 || shots[i - 1].bg !== s.bg
    if (echo && (c.type === 'bubble' || c.type === 'text' || (c.type === 'chip' && !newPlace))) { delete s.card; log(i, 'card', '', 'การ์ดซ้ำคำบรรยาย') }
  })

  // ⑧ จัดวางตัวละคร: ไม่ให้ทุกช็อตเรียงกลางภาพเหมือนกัน แต่คงฝั่งเดิมต่อเนื่องหลายช็อต (ไม่กระโดด)
  shots.forEach((s, i) => {
    const k = s.actors.filter((a) => art[a] && !isPropArt(a, art[a])).length // ของประกอบ ตัวเล่นจัดตำแหน่งเอง
    if (!k) return
    let at: number[]
    if (k === 1) at = [PUSH.has(s.cam) || i === 0 || i === n - 1 ? 0.5 : Math.floor(i / 3) % 2 ? 0.6 : 0.4]
    else at = Array.from({ length: k }, (_, j) => (k === 2 ? [0.3, 0.7][j] : 0.18 + (0.64 * j) / (k - 1)))
    s.at = at
  })

  // ⑩ ระยะภาพ: ฉากเดิมติดกันต้องเปลี่ยนระยะ (กว้าง/กลาง/ใกล้) ไม่ให้เห็นกรอบเดิมทั้งเรื่อง
  shots.forEach((s, i) => {
    const prev = shots[i - 1]
    let size: NonNullable<VectorShot['size']> = 'wide'
    if (i > 0 && i < n - 1 && s.bg === prev.bg && s.cam !== 'close') {
      size = beat(i) && prev.size !== 'close' ? 'close' : prev.size === 'mid' ? (shots[i - 2]?.size === 'close' ? 'wide' : 'close') : 'mid'
    }
    if ((s.size ?? 'wide') !== size) log(i, 'size', size, 'สลับระยะภาพ')
    s.size = size
  })

  // ⑨ ทรานซิชัน: เปลี่ยนฉากใช้ของไวยากรณ์ (จำกัด) นอกนั้นตัดตรง
  const tmap = (t: string): NonNullable<VectorShot['trans']> => (t === 'wipe' || t === 'slide' ? 'wipe' : t === 'iris' || t === 'zoom' ? 'dip' : 'fade')
  let used = 0
  const transCap = Math.max(1, Math.ceil(n / 4))
  shots.forEach((s, i) => {
    if (i === 0) return
    const want: NonNullable<VectorShot['trans']> = s.bg !== shots[i - 1].bg && used < transCap ? tmap(g.trans[used++ % g.trans.length]) : 'cut'
    if (s.trans !== want) { if (want !== 'cut' || s.trans) log(i, 'trans', want, 'เปลี่ยนฉากใช้ทรานซิชันของไวยากรณ์'); s.trans = want }
  })

  // รายงาน (แจ้งเฉยๆ แก้ด้วยโค้ดไม่ได้เพราะต้องเขียนบทใหม่)
  const bgs = new Set(shots.map((s) => s.bg)).size
  if (n >= 8 && bgs === 1) notes.push(`ทั้ง ${n} ช็อตใช้ฉากเดียว ภาพจะดูซ้ำ (แก้ที่บท: ให้สถานที่เปลี่ยนตามเนื้อเรื่อง)`)
  const cams = new Set(shots.map((s) => s.cam)).size
  if (n >= 8 && cams < 3) notes.push(`ใช้กล้องแค่ ${cams} แบบ`)
  return { vector: { art, shots } as VectorPlan, changes, notes, merged: dd.merged }
}

/** ตรวจสถิติแบบสั้น ใช้ในเทสต์และรายงาน */
export function vectorStats(v: VectorPlan) {
  const count = (f: (s: VectorShot) => string | undefined) => v.shots.reduce<Record<string, number>>((m, s) => { const k = f(s) ?? '-'; m[k] = (m[k] ?? 0) + 1; return m }, {})
  return {
    cams: count((s) => s.cam), bgs: new Set(v.shots.map((s) => s.bg)).size, labels: v.shots.filter((s) => s.label).length,
    pushes: v.shots.filter((s) => PUSH.has(s.cam)).length, artItems: Object.keys(v.art).length,
  }
}
