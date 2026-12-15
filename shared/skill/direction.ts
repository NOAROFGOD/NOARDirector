// แปลงความรู้จาก huashu-art-motion (MIT, 花叔) เป็นกฎที่โค้ดบังคับใช้ได้กับคำศัพท์ของ NOAR (view/cam/trans/hud/fx)
// ที่มา: references/animation-grammar/*.md (8 ไวยากรณ์ภาพ), references/镜头语言.md (ภาษากล้อง), scripts/storyboard_lint.py (กฎตรวจช็อต)
// ทั้งหมดทำงานด้วยโค้ด 0 Neurons และไม่แตะบทพูด (say) เด็ดขาด
import type { Plan, PlanShot } from '../director'
type Change = { n: number; field: string; to: string; rule: string }

type Cam = PlanShot['cam']
type Trans = NonNullable<PlanShot['trans']>

export interface Grammar {
  id: string
  name: string
  card: string // ไฟล์ไวยากรณ์ต้นฉบับใน skill pack
  genres: Partial<Record<string, number>> // น้ำหนักตามแนวเรื่อง
  words: [RegExp, number][] // คำในโจทย์/บท -> น้ำหนัก
  pushMax: number // สัดส่วนช็อตที่ push ได้สูงสุด (lint ⑯ / 镜头语言 §三)
  lateralFree: boolean // เลื่อนซ้าย/ขวาติดกันได้ (Vox/Whiteboard)
  reactionCut: boolean // ตัดเข้าหน้าตอนมุก/ช็อก (y4 storytime)
  textMax: number // สัดส่วนช็อตที่ตัวหนังสือเป็นพระเอก (lint ⑤)
  trans: Trans[] // ทรานซิชันประจำไวยากรณ์ (ใช้เติมที่เปลี่ยนฉากเท่านั้น)
  arc: { hook: string; build: string; peak: string; close: string }
  prompt: string
}

export const GRAMMARS: Grammar[] = [
  {
    id: 'y4_storytime', name: 'เล่าเรื่อง/ตลก (Storytime)', card: 'references/animation-grammar/y4_storytime.md',
    genres: { legend: 1.5, other: 0.5, whatif: 0.5 },
    words: [[/ตลก|มุก|แฟน|เพื่อน|ครอบครัว|ออฟฟิศ|แม่|พ่อ|ทะเลาะ|เลิก|คบ|รัก|เหงา|ดราม่า|ประสบการณ์|เรื่องเล่า|หนี|comedy|drama/gi, 1]],
    pushMax: 0.15, lateralFree: false, reactionCut: true, textMax: 0.15, trans: ['fade', 'iris'],
    arc: {
      hook: 'เปิดด้วยเหตุการณ์เล็กที่เห็นชัด คนพูดอยู่กลางภาพ view mid/close ไม่ขึ้นหัวข้อ',
      build: 'กล้องนิ่งเป็นหลัก ให้บทพูดเป็นพระเอก เปลี่ยนท่า/อารมณ์ตัวละครแทนการขยับกล้อง',
      peak: 'ก่อนมุก push ได้ 1 ครั้ง แล้วตัดเข้า face/close ทันทีตอนเฉลย อารมณ์ชัด (shock/shout/cry)',
      close: 'จบที่ปฏิกิริยาหรือการกระทำของตัวหลัก ค้างนิ่งสั้น ๆ ไม่จบด้วยการ์ดคำคม',
    },
    prompt: 'ภาษาเรื่องเล่า: บทพูดเป็นพระเอก ภาพคือมุกประกอบ ตัวละครเปลี่ยนท่าเร็วแล้วนิ่ง; มุกขายด้วยการ "ตัด" เข้า view face/close ทันที (ไม่ต้องมีทรานซิชัน); cam ใช้ still เป็นหลัก push เฉพาะก่อนเฉลยไม่เกินราวหนึ่งในเจ็ดของช็อต; ช็อตปฏิกิริยาหลังมุกต้องเห็นอารมณ์ชัด; trans ใช้เฉพาะเปลี่ยนฉากหรือย้อนอดีต (fade/iris) นอกนั้นว่าง',
  },
  {
    id: 'y1_kurzgesagt', name: 'อธิบายความรู้/วิทยาศาสตร์ (Kurzgesagt)', card: 'references/animation-grammar/y1_kurzgesagt.md',
    genres: { experiment: 2, whatif: 1.5 },
    words: [[/วิทยาศาสตร์|ทำไม|อธิบาย|กลไก|ความรู้|ร่างกาย|อวกาศ|ดวงดาว|เซลล์|พลังงาน|สมอง|ทดลอง|ธรรมชาติ|โลก|experiment|what if/gi, 1]],
    pushMax: 0.3, lateralFree: false, reactionCut: false, textMax: 0.3, trans: ['zoom', 'iris'],
    arc: {
      hook: 'แปลงแนวคิดนามธรรมเป็นของชิ้นเดียวที่เห็นได้ วางกลางภาพ view wide/mid',
      build: 'กล้องเดินทางระหว่างสเกล: wide → mid → close (push) แล้ว pull ออกมาเมื่อขึ้นประเด็นใหม่',
      peak: 'เข้า close/face กับของหลักตอนเฉลยกลไก ใช้ push หรือ zoom ครั้งเดียว',
      close: 'pull ถอยให้เห็นภาพรวม ปิดด้วยการกระทำของของหลัก',
    },
    prompt: 'ภาษาอธิบายความรู้: แปลงแนวคิดนามธรรมเป็น "ของชิ้นเดียว" ที่เห็นได้ใช้ซ้ำทั้งเรื่อง; กล้องเดินทางข้ามสเกล wide→mid→close (push) แล้ว pull กลับเมื่อขึ้นประเด็นใหม่ ห้าม push ติดกัน; ฉากหลังขยับเบา ๆ ได้ (fx motes/sparkle/stars) ตัวหลักเปลี่ยนตามจังหวะบทแล้วนิ่ง; trans ใช้ zoom/iris ตอนข้ามสเกล; HUD tape/circle/scan ใช้ชี้ชิ้นส่วนที่บทพูดถึง',
  },
  {
    id: 'y2_vox', name: 'สืบสวน/ประวัติ/ข่าว (Vox)', card: 'references/animation-grammar/y2_vox.md',
    genres: { history: 2 },
    words: [[/ประวัติ|คดี|สืบ|ข่าว|หลักฐาน|ปริศนา|ความจริง|สงคราม|อดีต|ฆาตกร|ขโมย|โกง|แฉ|history/gi, 1]],
    pushMax: 0.2, lateralFree: true, reactionCut: false, textMax: 0.3, trans: ['wipe', 'slide'],
    arc: {
      hook: 'เปิดที่หลักฐานชิ้นแรกหรือคำถามที่เห็นเป็นรูปธรรม view mid',
      build: 'กล้องเลื่อน left/right ไล่หลักฐานทีละชิ้น (ใช้ติดกันได้) push เฉพาะชิ้นที่ต้องอ่าน แล้วเลื่อนออก',
      peak: 'หลักฐานสำคัญเต็มจอ close + HUD scan/circle/target ชี้พิรุธ',
      close: 'pull ถอยให้เห็นทุกหลักฐานบนโต๊ะ/ฉากเดียวกัน',
    },
    prompt: 'ภาษาสืบสวน: ให้หลักฐานเป็นของจริงที่วางอยู่ในฉาก กล้องเลื่อน left/right ไล่จากชิ้นหนึ่งไปอีกชิ้นเป็นภาษาหลัก (ใช้ติดกันได้); push เฉพาะชิ้นที่ต้องอ่าน แล้วเลื่อนออก/pull; HUD scan/circle/target/tape เฉพาะตอนชี้หลักฐานที่บทพูดถึงจริง; hold ใช้ magnifier/paper/scroll; trans ใช้ wipe/slide ตอนเปลี่ยนสถานที่หรือยุค',
  },
  {
    id: 'y3_whiteboard', name: 'สอน/ขั้นตอน/ลิสต์ (Whiteboard)', card: 'references/animation-grammar/y3_whiteboard.md',
    genres: {},
    words: [[/สอน|วิธี|ขั้นตอน|เรียน|เคล็ดลับ|ทำอย่างไร|ทำยังไง|\d+\s*(?:วิธี|ข้อ|อย่าง|ขั้นตอน)|tips/gi, 1.2]],
    pushMax: 0.2, lateralFree: true, reactionCut: false, textMax: 0.3, trans: ['wipe', 'slide'],
    arc: {
      hook: 'เปิดที่ปัญหาที่เห็นเป็นรูปธรรม 1 อย่าง แล้วบอกว่ามีกี่ขั้น/กี่วิธี',
      build: 'ทีละขั้น 1 ภาพ 1 ความคิด กล้องเลื่อนตามเนื้อหา แต่ละข้อใช้ของ/ท่าต่างกัน',
      peak: 'ข้อที่สำคัญที่สุดเข้า close มี HUD quest/tape ชี้ชื่อข้อ',
      close: 'pull ถอยให้เห็นภาพรวมทุกข้อ จบด้วยการกระทำของตัวหลัก',
    },
    prompt: 'ภาษาสอนทีละขั้น: หนึ่งช็อตหนึ่งขั้น ใช้ของ/ท่าไม่ซ้ำกันในแต่ละข้อ; กล้องเลื่อน left/right ตามเนื้อหาได้ต่อเนื่อง push เฉพาะบรรทัดที่ต้องอ่านแล้วถอยออก; ปิดด้วย pull ให้เห็นภาพรวม; HUD quest/tape ชี้ชื่อข้อเมื่อบทพูดถึง; trans wipe/slide เมื่อขึ้นข้อใหม่ในฉากใหม่',
  },
  {
    id: 't2_keynote', name: 'สินค้า/แอป/เทคโนโลยี (Keynote)', card: 'references/animation-grammar/t2_keynote_ui.md',
    genres: {},
    words: [[/สินค้า|แอป|เทคโนโลยี|เปิดตัว|มือถือ|รีวิว|ฟีเจอร์|ไอโฟน|เกม|แกดเจ็ต|\bai\b/gi, 1]],
    pushMax: 0.15, lateralFree: false, reactionCut: false, textMax: 0.3, trans: ['fade', 'zoom'],
    arc: {
      hook: 'สินค้า/หน้าจอเป็นพระเอก เต็มภาพ view mid/close ไม่ขึ้นหัวข้อ',
      build: 'หนึ่งฉากหนึ่งเรื่อง กล้อง still/drift ให้อ่านทัน push ได้หนึ่งครั้งต่อชิ้นที่อ่านไม่ออก',
      peak: 'จุดขายสำคัญ close + HUD notify/stat เฉพาะที่บทพูดถึง',
      close: 'pull หรือ still ที่ภาพสินค้ารวม',
    },
    prompt: 'ภาษาเปิดตัวสินค้า: หนึ่งฉากหนึ่งเรื่อง ของ/หน้าจอเป็นพระเอก; cam ใช้ still/drift ให้อ่านทัน push ได้ครั้งเดียวต่อสิ่งที่อ่านไม่ออก แล้ว pull/เลื่อนออก; hold phone และ HUD notify/stat เมื่อบทพูดถึงจริง; trans fade/zoom แบบสุภาพ ไม่ใส่ทรานซิชันเพื่อประดับ',
  },
  {
    id: 't3_finance', name: 'ตัวเลข/การเงิน/ข้อมูล (Finance chart)', card: 'references/animation-grammar/t3_finance_chart.md',
    genres: {},
    words: [[/ตัวเลข|สถิติ|เงิน|หนี้|ธุรกิจ|ข้อมูล|เศรษฐกิจ|หุ้น|ภาษี|ดอกเบี้ย|ราคา|กำไร|ล้านบาท|เปอร์เซ็นต์|%/g, 1]],
    pushMax: 0.15, lateralFree: false, reactionCut: false, textMax: 0.3, trans: ['fade', 'wipe'],
    arc: {
      hook: 'เปิดด้วยของที่แทนเงิน/ข้อมูลชิ้นเดียว (เหรียญ ใบเสร็จ กระปุก) ที่กำลังทำอะไรบางอย่าง',
      build: 'การ์ด/ข้อมูลโผล่ขณะกล้อง still ตัวเลขต้องตรงกับที่บทพูด',
      peak: 'ตัวเลขสำคัญ 1-2 จุดทั้งเรื่อง: push เข้า close + HUD counter',
      close: 'pull ถอยให้เห็นภาพรวม ไม่จบด้วยการ์ดตัวเลข',
    },
    prompt: 'ภาษาข้อมูล: ตัวเลขบนจอต้องตรงกับที่บทพูดและห้ามแต่งเอง; กล้อง still ตอนการ์ด/ข้อมูลโผล่ให้อ่านทัน; push เฉพาะตัวเลขสำคัญ 1-2 จุดทั้งเรื่อง (ไม่ใช่ทุกตัวเลข); HUD counter/stat เฉพาะเมื่อบทพูดตัวเลขนั้น; ตัวหนังสือเป็นพระเอกไม่เกิน 30% ของช็อต; trans fade/wipe',
  },
  {
    id: 'y6_presenter', name: 'ผู้บรรยายเล่าธุรกิจ/แบรนด์', card: 'references/animation-grammar/y6_presenter_explainer.md',
    genres: { other: 0.4 },
    words: [[/บริษัท|แบรนด์|ผู้ก่อตั้ง|สตาร์ทอัพ|ล้มละลาย|ผลิตภัณฑ์|ซีอีโอ|ธุรกิจ/g, 1]],
    pushMax: 0.25, lateralFree: false, reactionCut: true, textMax: 0.3, trans: ['slide', 'wipe'],
    arc: {
      hook: 'ผู้บรรยายอยู่กลางภาพพร้อมของที่แทนเรื่อง view mid',
      build: 'ผู้บรรยายสลับกับช็อตของ/แผนภาพ ปฏิกิริยาอารมณ์ชัดเมื่อข้อมูลน่าตกใจ',
      peak: 'ตัดเข้า close/face ตอนข้อมูลพลิก',
      close: 'pull ถอยให้เห็นผู้บรรยายกับภาพรวม',
    },
    prompt: 'ภาษาผู้บรรยายเล่าธุรกิจ: ตัวละครผู้บรรยายเดินเรื่องระหว่างของ แผนภาพ และคำสำคัญ; สลับช็อตคนกับช็อตของ; ข้อมูลน่าตกใจให้ตัดเข้า close/face พร้อมอารมณ์ชัด; trans slide/wipe เมื่อเปลี่ยนหัวข้อ; push ไม่เกินราวหนึ่งในสี่',
  },
]

/** เลือกไวยากรณ์ภาพจากโจทย์/บท + แนวเรื่อง ด้วยคะแนนรวม (แทนการเอา 2 ไฟล์แรกตามลำดับโค้ด) */
export function pickGrammar(text: string, genre = 'other'): Grammar {
  const scored = GRAMMARS.map((g) => {
    let s = g.genres[genre] ?? 0
    for (const [re, w] of g.words) s += Math.min(4, (text.match(re) ?? []).length) * w
    return { g, s }
  })
  scored.sort((a, b) => b.s - a.s)
  return scored[0].s > 0 ? scored[0].g : GRAMMARS[0]
}

export const grammarPrompt = (g: Grammar) => `[SKILL GRAMMAR · ${g.name} — ใช้กับการจัดภาพเท่านั้น ห้ามแก้บทพูด; ใช้ภายใต้ schema และข้อกำหนดผู้ใช้]\n${g.prompt}`

/** คำแนะนำตามตำแหน่งช็อตในโครงเรื่อง (ใส่ในขั้นจัดภาพของแต่ละชุด) */
export function grammarVisualGuide(g: Grammar, from: number, to: number, total: number) {
  const hookEnd = Math.max(2, Math.round(total * 0.08))
  const peakFrom = Math.round(total * 0.62), peakTo = Math.round(total * 0.8)
  const roles = new Set<keyof Grammar['arc']>()
  for (let n = from; n <= to; n++) roles.add(n <= hookEnd ? 'hook' : n > total - 2 ? 'close' : n >= peakFrom && n <= peakTo ? 'peak' : 'build')
  const label = { hook: 'ฮุก', build: 'ดำเนินเรื่อง', peak: 'จุดพีค', close: 'ปิดเรื่อง' } as const
  const lines = [...roles].map((r) => `- ${label[r]}: ${g.arc[r]}`).join('\n')
  return `${grammarPrompt(g)}\nช็อต ${from}-${to} จากทั้งหมด ${total}:\n${lines}`
}

const EMOTIVE = ['shock', 'shout', 'cry', 'angry', 'wonder', 'worry', 'sly']
const REACT = ['shock', 'shout', 'cry', 'angry', 'wonder']
const isLateral = (c?: string) => c === 'left' || c === 'right'

/** ตรวจตามกฎ storyboard_lint (ที่แปลงมาใช้กับ NOAR) — issues = ต้องแก้ได้ด้วยโค้ด, notes = แจ้งเฉยๆ */
export function skillLint(plan: Plan, g: Grammar) {
  const s = plan.shots, n = s.length
  const issues: string[] = [], notes: string[] = []
  const pushes = s.filter((x) => x.cam === 'push').length
  if (pushes > Math.ceil(n * g.pushMax)) issues.push(`push เกินสัดส่วน ${pushes}/${n}`)
  for (let i = 2; i < n; i++) {
    const a = s[i - 2].cam, b = s[i - 1].cam, c = s[i].cam
    if (a === 'push' && b === 'push') issues.push(`push ติดกัน ${i - 1}-${i + 1}`)
    else if (a === b && b === c && a !== 'still' && a !== 'drift' && !(g.lateralFree && isLateral(a))) issues.push(`cam ${a} ซ้ำ 3 ช็อต ${i - 1}-${i + 1}`)
    if (s[i - 2].view === s[i - 1].view && s[i - 1].view === s[i].view) issues.push(`view ${s[i].view} ซ้ำ 3 ช็อต ${i - 1}-${i + 1}`)
  }
  if (s.filter((x) => x.cam === 'shake').length > Math.max(1, Math.ceil(n / 8))) issues.push('shake เกินสัดส่วน')
  if (s[0]?.card) issues.push('ช็อตแรกเป็นการ์ดตัวหนังสือ')
  if (n > 1 && s[n - 1]?.card) issues.push('ช็อตสุดท้ายเป็นการ์ดตัวหนังสือ')
  const cards = s.filter((x) => x.card).length
  if (cards > Math.ceil(n * g.textMax)) issues.push(`การ์ดตัวหนังสือเกินสัดส่วน ${cards}/${n}`)
  const long = s.filter((x) => x.sec > 8).length
  if (long) notes.push(`ช็อตยาวเกิน 8 วินาที ${long} ช็อต (แก้ไม่ได้โดยไม่แตะบทพูด)`)
  return { issues, notes }
}

/** แก้ด้วยโค้ดตามกฎของ skill: ไม่แตะ say/บท เปลี่ยนเฉพาะ view/cam/card/trans */
export function skillRepair(plan: Plan, g: Grammar): { plan: Plan; changes: Change[] } {
  const changes: Change[] = []
  const shots = plan.shots.map((s) => ({ ...s }))
  const n = shots.length
  const log = (i: number, field: string, to: string, rule: string) => changes.push({ n: i + 1, field, to, rule: `skill:${g.id}:${rule}` })
  const lateral = (i: number): Cam => (shots[i - 1]?.cam === 'left' ? 'right' : 'left')
  const setCam = (i: number, cam: Cam, rule: string) => {
    const want: Cam = shots[i].card && cam !== 'still' && cam !== 'drift' ? 'still' : cam // การ์ดต้องกล้องนิ่ง
    if (shots[i].cam === want) return
    shots[i].cam = want
    log(i, 'cam', want, rule)
  }
  const release = (i: number): Cam => (shots[i].view === 'wide' ? (g.lateralFree ? lateral(i) : 'drift') : 'pull')

  // ⑤⑧④ การ์ดตัวหนังสือ: ช็อตแรก/สุดท้ายต้องไม่ใช่ตัวหนังสือล้วน และรวมไม่เกินสัดส่วน
  const dropCard = (i: number, rule: string) => { delete shots[i].card; log(i, 'card', '', rule) }
  if (shots[0]?.card) dropCard(0, 'ช็อตแรกต้องเป็นเหตุการณ์ ไม่ใช่การ์ด')
  if (n > 1 && shots[n - 1].card) { dropCard(n - 1, 'ช็อตสุดท้ายต้องจบที่การกระทำ ไม่ใช่การ์ด'); setCam(n - 1, 'pull', 'ปิดเรื่องด้วยการถอย') }
  const cardIdx = () => shots.map((s, i) => (s.card ? i : -1)).filter((i) => i >= 0)
  const textCap = Math.ceil(n * g.textMax)
  while (cardIdx().length > textCap) {
    const idx = cardIdx()
    const adjacent = idx.filter((i) => shots[i - 1]?.card || shots[i + 1]?.card)
    dropCard((adjacent.length ? adjacent : idx).slice(-1)[0], 'ตัวหนังสือเป็นพระเอกเกินสัดส่วน')
  }

  // ภาษากล้อง: shake จำกัด, push ต้องมีไปมีกลับ, ไม่ซ้ำกล้องเดิม 3 ช็อต
  let shakes = 0
  const shakeCap = Math.max(1, Math.ceil(n / 8))
  shots.forEach((s, i) => { if (s.cam === 'shake' && ++shakes > shakeCap) setCam(i, 'drift', 'shake เฉพาะจุดพีค') })
  shots.forEach((s, i) => { if (i > 0 && s.cam === 'push' && shots[i - 1].cam === 'push') setCam(i, release(i), 'push ต้องมีถอย (ห้ามเข้าอย่างเดียวติดกัน)') })
  const pushCap = Math.ceil(n * g.pushMax)
  const pushIdx = () => shots.map((s, i) => (s.cam === 'push' ? i : -1)).filter((i) => i >= 0)
  while (pushIdx().length > pushCap) {
    const idx = pushIdx().sort((a, b) => Number(EMOTIVE.includes(shots[a].mood)) - Number(EMOTIVE.includes(shots[b].mood)) || a - b) // เก็บ push ที่เป็นจุดอารมณ์ไว้
    const i = idx[0]
    setCam(i, g.lateralFree ? lateral(i) : 'drift', 'push เกินสัดส่วนของไวยากรณ์นี้')
  }
  for (let i = 2; i < n; i++) {
    const a = shots[i - 2].cam, b = shots[i - 1].cam, c = shots[i].cam
    if (a === b && b === c && c !== 'still' && c !== 'drift' && !(g.lateralFree && isLateral(c))) setCam(i, c === 'push' ? 'pull' : isLateral(c) ? (c === 'left' ? 'right' : 'left') : 'still', 'กล้องเดิมซ้ำ 3 ช็อต')
  }

  // y4: ตัดเข้าหน้าตอนมุก/ช็อก (ปฏิกิริยา)
  if (g.reactionCut) {
    let used = 0
    const cap = Math.max(1, Math.ceil(n / 6))
    shots.forEach((s, i) => {
      if (i === 0 || used >= cap || s.card || !REACT.includes(s.mood) || shots[i - 1].mood === s.mood) return
      if (s.view === 'wide' || s.view === 'mid') {
        s.view = s.mood === 'shock' || s.mood === 'shout' ? 'face' : 'close'
        log(i, 'view', s.view, 'ตัดเข้าปฏิกิริยาตอนมุก/ช็อก'); used++
        if (s.cam === 'push') setCam(i, 'still', 'ตัดเข้าแล้วค้างนิ่ง')
      }
    })
  }

  // ต้นฉากใหม่ใช้ wide ปูพื้น (จำกัดจำนวน ไม่ทำให้ wide ซ้ำติดกัน)
  let est = 0
  const estCap = Math.max(1, Math.ceil(n / 5))
  shots.forEach((s, i) => {
    if (i === 0 || est >= estCap || s.card || s.bg === shots[i - 1].bg || EMOTIVE.includes(s.mood)) return
    if (s.view !== 'wide' && shots[i - 1].view !== 'wide') { s.view = 'wide'; log(i, 'view', 'wide', 'ต้นฉากใหม่ปูพื้นด้วย wide'); est++ }
  })

  // view เดิม 3 ช็อต (ไม่นับ cam) -> เปลี่ยนระยะช็อตกลาง
  for (let i = 2; i < n; i++) {
    if (shots[i - 2].view === shots[i - 1].view && shots[i - 1].view === shots[i].view) {
      const m = shots[i - 1]
      const next = m.card ? (m.view === 'wide' ? 'mid' : 'wide') : ({ wide: 'mid', mid: 'close', close: 'mid', face: 'close' } as const)[m.view]
      m.view = next as typeof m.view
      log(i - 1, 'view', next, 'view เดิมซ้ำ 3 ช็อต')
    }
  }

  // ทรานซิชันประจำไวยากรณ์: เติมเฉพาะที่เปลี่ยนฉากและยังว่าง (ไม่เกิน 1 ใน 5 ของช็อตรวมที่มีอยู่)
  let transCount = shots.filter((s) => s.trans).length
  const transCap = Math.max(1, Math.ceil(n / 5))
  shots.forEach((s, i) => {
    if (i === 0 || s.trans || transCount >= transCap || s.bg === shots[i - 1].bg) return
    s.trans = g.trans[transCount % g.trans.length]; transCount++
    log(i, 'trans', s.trans, 'เปลี่ยนฉากใช้ทรานซิชันของไวยากรณ์')
  })

  // ด่านสุดท้าย: ช็อตที่มีการ์ดต้องใช้กล้องนิ่ง/ลอยเบา ๆ เสมอ (อ่านไม่ทันถ้ากล้องเคลื่อน)
  shots.forEach((s, i) => { if (s.card && s.cam !== 'still' && s.cam !== 'drift') setCam(i, 'still', 'การ์ดต้องกล้องนิ่ง') })

  return { plan: { ...plan, shots }, changes }
}
