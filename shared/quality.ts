// ตรวจบทด้วยโค้ด (ไม่เสีย Neurons) ใช้ทั้งส่งให้ Revise และตัดสินว่าบทแก้ดีขึ้นจริงไหม
export interface Issue { n: number; code: string; problem: string; fix: string }

const visible = (s: string) => s.replace(/[ัิ-ฺ็-๎\s]/g, '').length
const grams = (s: string) => {
  const t = s.replace(/[\s|]/g, '')
  return new Set(Array.from({ length: Math.max(0, t.length - 2) }, (_, i) => t.slice(i, i + 3)))
}
const similar = (a: Set<string>, b: Set<string>) => {
  let hit = 0
  for (const x of a) if (b.has(x)) hit++
  return hit / Math.max(1, a.size + b.size - hit)
}
const toArabic = (s: string) => s.replace(/[๐-๙]/g, (c) => String(c.charCodeAt(0) - 0x0e50)).replace(/,/g, '')

export function checkScript(shots: { say?: unknown }[], facts = ''): Issue[] {
  const says = shots.map((s) => String(s?.say ?? '').trim())
  const known = toArabic(facts)
  const sigs = says.map(grams)
  const out: Issue[] = []
  says.forEach((say, i) => {
    const add = (code: string, problem: string, fix: string) => out.push({ n: i + 1, code, problem, fix })
    const twin = sigs.slice(0, i).findIndex((g) => similar(g, sigs[i]) >= 0.72)
    if (twin >= 0) add('duplicate', `ซ้ำกับช็อต ${twin + 1}`, 'เขียนให้เกิดเหตุการณ์หรือข้อมูลใหม่')
    if (i === 0 && /^(สวัสดี|วันนี้เราจะ|หลายคน(คง)?(เคย)?|เคยสงสัย|มาดูกัน|คลิปนี้)/.test(say)) add('weak_hook', 'ฮุกเกริ่นหรือทักทาย', 'เปิดด้วยสิ่งที่ขัดกันหรือผลลัพธ์ที่น่าตกใจ')
    if ((say.match(/ข้อ(?:ที่)?\s*(?:\d+|แรก|หนึ่ง|สอง|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ|สุดท้าย)/g)?.length ?? 0) >= 2) add('double_count', 'ประกาศเลขข้อซ้ำในช็อตเดียว', 'พูดเลขข้อครั้งเดียวแล้วเริ่มที่การกระทำ')
    if (visible(say) > (i === 0 ? 55 : 75)) add('too_long', 'บทยาวเกินอ่านทัน', 'ตัดให้เหลือความคิดเดียว')
    if (visible(say) < 8) add('too_short', 'บทสั้นจนไม่เดินเรื่อง', 'บอกเหตุการณ์ที่เห็นได้')
    if (/รู้สึก(เศร้า|เสียใจ|ดีใจ|โกรธ|กลัว|กังวล|ตกใจ|ผิด)\S{0,6}(มาก|สุด|เหลือเกิน)/.test(say)) add('told_emotion', 'บอกอารมณ์แทนการแสดง', 'เปลี่ยนเป็นการกระทำกับคนหรือของ')
    if (/(งานวิจัย|ผลสำรวจ|นักวิทยาศาสตร์(ค้น)?พบ|ตามข้อมูลของ|สถิติ(บอก|ระบุ))/.test(say) && !/(งานวิจัย|สำรวจ|ข้อมูล|สถิติ|พบว่า)/.test(facts)) add('unsupported_source', 'อ้างแหล่งที่ผู้ใช้ไม่ได้ให้', 'ตัดการอ้างแหล่ง')
    const nums = (toArabic(say).match(/\d+(\.\d+)?/g) ?? []).filter((x) => !known.includes(x))
    if (nums.length) add('unsupported_number', `ตัวเลขไม่มีในข้อมูลผู้ใช้: ${nums.join(' ')}`, 'ตัดตัวเลขออก')
    if (/\||\b(PSY|EMO|REL|DLG|DIR)\d\d\b|NOAR/.test(say)) add('leak', 'มีรหัสหรือเครื่องหมายภายในหลุดในบท', 'ลบออก')
  })
  return out
}

/**
 * ตัดช็อต "ท้ายเรื่อง" ที่ซ้ำกับช็อตก่อนหน้าเป็นก้อน (ผู้เขียนเติมให้ครบจำนวนช็อต) คืนบทที่เหลือและเลขช็อตที่ตัด
 * ทำเฉพาะเมื่อซ้ำต่อเนื่องจนจบเรื่อง ≥ 3 ช็อต และช็อตที่เหลือไม่ต่ำกว่า minKeep
 */
export function dropDuplicateTail<T extends { say?: unknown }>(shots: T[], facts = '', minKeep = 12): { shots: T[]; dropped: number[] } {
  const dup = new Set(checkScript(shots, facts).filter((x) => x.code === 'duplicate').map((x) => x.n))
  let cut = shots.length
  while (cut > 0 && dup.has(cut)) cut--
  const dropped: number[] = []
  for (let n = cut + 1; n <= shots.length; n++) dropped.push(n)
  if (dropped.length < 3 || cut < minKeep) return { shots, dropped: [] }
  return { shots: shots.slice(0, cut), dropped }
}

// ───────────────────────── ตรวจโครงเรื่อง (ด้วยโค้ด ไม่เสีย Neurons) ─────────────────────────
// เรียนจากคลิปตัวอย่างที่ผู้ใช้ส่งมา: เรื่องที่ดูรู้เรื่องมี "เหตุ→ผล" ต่อกันทุกช็อต, ตัวละครคุยโต้ตอบกัน,
// ครบทุกข้อตามที่พาดหัวบอก และตอนจบย้อนกลับไปหาฮุก — ทั้งหมดนี้ตรวจได้ด้วยโค้ดก่อนเรียกโมเดลตรวจ
const LINK = /(เพราะ|เลยต้อง|ก็เลย|เลย|แต่แล้ว|แต่|พอ|จนกระทั่ง|จนถึง|ดังนั้น|เพราะฉะนั้น|ผลคือ|ทำให้|หลังจากนั้น|หลังจาก|ทันที|ก่อนที่|เมื่อ|สุดท้าย|ปรากฏว่า)/
const QUOTE = /[“”"„「」『』]/
const NUM_WORD = ['', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า', 'สิบ']
const LIST_NOUN = '(?:วิธี|ข้อ|อย่าง|ขั้นตอน|เทคนิค|แผน|เคล็ดลับ|สิ่ง|เหตุผล)'

/** จำนวนข้อที่พาดหัวสัญญาไว้ เช่น "7 วิธีหนีแฟน" → 7 (ไม่มี/น้อยกว่า 3 = ไม่ใช่เรื่องแบบลิสต์) */
export function promisedCount(facts: string): number {
  const t = toArabic(facts)
  const m = t.match(new RegExp(`(\\d{1,2}|${NUM_WORD.slice(1).join('|')})\\s*${LIST_NOUN}`))
  if (!m) return 0
  const n = /^\d/.test(m[1]) ? Number(m[1]) : NUM_WORD.indexOf(m[1])
  return n >= 3 && n <= 10 ? n : 0
}

export function checkStory(shots: { say?: unknown }[], facts = ''): Issue[] {
  const says = shots.map((s) => String(s?.say ?? '').trim())
  const n = says.length
  const out: Issue[] = []
  if (n < 8) return out
  const add = (at: number, code: string, problem: string, fix: string) => out.push({ n: Math.min(n, Math.max(1, at)), code, problem, fix })

  // 1) เหตุ→ผล: ช็อตที่ 3 เป็นต้นไป ถ้า 3 ช็อตติดไม่มีตัวเชื่อมเหตุผลเลย = เรียงเหตุการณ์ลอยๆ
  let run = 0, reported = 0
  for (let i = 1; i < n; i++) {
    run = LINK.test(says[i]) || QUOTE.test(says[i]) ? 0 : run + 1
    if (run >= 3 && reported < 3) {
      add(i + 1, 'story_no_cause', `ช็อต ${i - 1}-${i + 1} เรียงเหตุการณ์ ไม่มีเหตุ-ผลเชื่อมกัน`, 'เปิดช็อตด้วยผลของช็อตก่อน (พอ… / เพราะ… / เลย… / แต่แล้ว…)')
      reported++; run = 0
    }
  }
  // 2) บทสนทนา: อย่างน้อย 15% ของช็อต (ขั้นต่ำ 2) ต้องเป็นคำพูดของตัวละครในเครื่องหมายคำพูด
  const talk = says.filter((s) => QUOTE.test(s)).length
  if (talk < Math.max(2, Math.floor(n * 0.15))) add(Math.ceil(n / 2), 'story_no_dialogue', `มีบทสนทนาแค่ ${talk}/${n} ช็อต ตัวละครแทบไม่โต้ตอบกัน`, 'ให้ตัวละครสองคนพูดโต้กันด้วยเครื่องหมายคำพูด “…” โดยคำตอบต้องรับคำพูดก่อนหน้า')
  // 3) ตอนจบต้องย้อนถึงฮุก: ใช้ร่วมกันอย่างน้อย 2 กลุ่มตัวอักษร (3-gram)
  const a = grams(says[0]), b = grams(says[n - 1])
  let shared = 0
  for (const x of a) if (b.has(x)) shared++
  if (shared < 2) add(n, 'story_no_callback', 'ตอนจบไม่ย้อนกลับไปหาฮุกช็อตแรก', 'ปิดด้วยคำหรือภาพจากช็อต 1 ในความหมายใหม่')
  // 4) หัวข้อแบบลิสต์ต้องพูดครบทุกข้อ
  const total = promisedCount(facts)
  if (total) {
    const joined = toArabic(says.join(' '))
    const missing: number[] = []
    for (let k = 1; k <= total; k++) {
      const first = k === 1 ? '|แรก' : ''
      const hit = new RegExp(`${LIST_NOUN}(?:ที่)?\\s*(?:${k}|${NUM_WORD[k]}${first})`).test(joined) || new RegExp(`(?:^|\\s)${k}[.)]`).test(joined)
      // “ข้อสุดท้าย” นับเป็นข้อที่ N (เดิมแจ้งว่าขาดข้อ 7 ทั้งที่บทพูดครบแล้ว)
      const last = k === total && new RegExp(`${LIST_NOUN}\\s*สุดท้าย`).test(joined)
      if (!hit && !last) missing.push(k)
    }
    if (missing.length) add(n, 'story_list_incomplete', `พาดหัวสัญญา ${total} ข้อ แต่บทไม่ได้พูดถึงข้อ ${missing.join(', ')}`, `เพิ่มข้อ ${missing.join(', ')} ให้ครบ (ข้อละ 2 ช็อต: ลงมือทำ + ผลที่ตามมา)`)
  }
  return out
}

/** จำนวนช็อตขั้นต่ำของเรื่องแบบลิสต์: ข้อละ 2 ช็อต + ฮุก + เปิดเรื่อง + ปิด (ไม่ใช่ลิสต์ = 0) */
export const listMinShots = (facts: string) => { const n = promisedCount(facts); return n ? n * 2 + 3 : 0 }

/** ปัญหาระดับโครงเรื่องที่การแก้รายช็อตซ่อมไม่ได้ (เพิ่มช็อตไม่ได้) ต้องเขียนร่างใหม่ */
export const structuralIssues = (shots: { say?: unknown }[], facts = '') =>
  checkStory(shots, facts).filter((x) => x.code === 'story_no_dialogue' || x.code === 'story_list_incomplete')

// ───────────────────────── ตรวจฉากและตอนจบ (ด้วยโค้ด ไม่เสีย Neurons) ─────────────────────────
// เรื่องที่ติดฉากเดียวทั้งคลิปจะได้ภาพเดียวทั้งเรื่อง (ขั้นภาพล็อต bg ตามชื่อฉาก) และผู้ตรวจ AI แก้ภายหลังไม่ได้
// จึงตรวจตั้งแต่ขั้นบท และระบุช็อตที่ต้องย้ายฉากให้ Revise ชัดๆ

const CODE_SCENE = /^[a-z0-9_]+$/
const ASKS_COMMENT = /(คอมเมนต์|ความเห็น|บอกเรา|บอกหน่อย|เลือกไหม|อยากเลือก|ยังอยาก|คุณจะ|ถ้าเป็นคุณ)/

export function checkScenes(shots: { say?: unknown; scene?: unknown }[], ending = ''): Issue[] {
  const n = shots.length
  const out: Issue[] = []
  if (n < 10) return out
  const add = (at: number, code: string, problem: string, fix: string) => out.push({ n: Math.min(n, Math.max(1, at)), code, problem, fix })
  const scenes = shots.map((s) => String(s?.scene ?? '').trim())
  const count = new Map<string, number>()
  scenes.forEach((x) => count.set(x, (count.get(x) ?? 0) + 1))
  const [top, topN] = [...count.entries()].sort((a, b) => b[1] - a[1])[0]
  const need = Math.max(4, Math.min(8, Math.ceil(n / 4)))
  if (count.size < need || topN > n * 0.45) {
    // ชี้ช็อตในฉากหลักที่ควรย้าย: เว้นทุกช็อต เริ่มจากช็อต 3 (ไม่แตะฮุกและช็อตปิด) พอให้ฉากหลักเหลือไม่เกิน 40%
    const keep = Math.floor(n * 0.4)
    const idx = scenes.map((x, i) => (x === top ? i + 1 : 0)).filter((i) => i > 2 && i < n)
    const move = idx.filter((_, k) => k % 2 === 1).slice(0, Math.max(3, topN - keep))
    for (const i of move) add(i, 'scene_variety', `ฉาก “${top}” กิน ${Math.round((topN / n) * 100)}% (มี ${count.size} ฉาก ต้องมีอย่างน้อย ${need})`, 'ย้ายช็อตนี้ไปฉากใหม่ที่ตรงเหตุการณ์ เช่น หน้าจอมือถือ ย้อนอดีต ภาพใกล้ของสิ่งของ ห้องอื่น หรือถนน ตั้งชื่อฉากไทยสั้นๆ')
  }
  if (CODE_SCENE.test(scenes[0]) || scenes.filter((x) => CODE_SCENE.test(x)).length > n / 2)
    add(1, 'scene_code_name', 'ชื่อฉากเป็นรหัสอังกฤษ (เช่น house_yard_day) ทำให้ขั้นภาพเลือกฉากหลังไม่ตรงเรื่อง', 'ตั้งชื่อฉากภาษาไทย 2-4 คำ เช่น “ครัวตอนเช้า”')
  const last = String(shots[n - 1]?.say ?? '')
  if (ending && ending !== 'question' && ASKS_COMMENT.test(last))
    add(n, 'ending_mismatch', `ending เป็น ${ending} แต่ช็อตสุดท้ายเป็นคำถามชวนคอมเมนต์`, 'ปิดด้วยการกระทำหรือคำจากช็อต 1 ในความหมายใหม่ แล้วย้ายคำชวนคอมเมนต์ไปไว้ใน caption')
  return out
}

// ───────────────────────── ซ่อมฉากด้วยโค้ด (0 Neurons) ─────────────────────────
// ถ้าบทติดฉากเดียว/ใช้ชื่อรหัส ให้ตั้งชื่อฉากไทยจากเนื้อบทเอง โดยไม่แตะ say ทำก่อนส่ง Critic จึงไม่เสียงบรอบแก้
const SCENE_RULES: [RegExp, string][] = [
  [/(ความทรงจำ|ย้อนกลับไป|ย้อนไป|เมื่อ(?:สิบ|ห้า|ยี่สิบ|หลาย)?ปี|สมัยก่อน|ตอนเด็ก|ในตอนนั้น)/, 'ความทรงจำ'],
  [/(หน้าจอ|มือถือ|แจ้งเตือน|ข้อความ|แอป(?!เปิล)|แผงควบคุม|กราฟ|ตัวเลข|ระบบ(?:ตรวจ|แจ้ง|บอก))/, 'หน้าจอและระบบ'],
  [/(ไซเรน|หน้าต่าง|นอกบ้าน|ถนน|ข้างนอก|รถ|ฝูงชน|ท้องฟ้า|เมือง)/, 'ถนนและนอกบ้าน'],
  [/(ข้าว|จาน|ช้อน|อาหาร|รสชาติ|โต๊ะ|ครัว)/, 'โต๊ะอาหาร'],
  [/(ออฟฟิศ|ประชุม|ทำงาน|เจ้านาย|เงินเดือน)/, 'ที่ทำงาน'],
  [/(โรงเรียน|ห้องเรียน|ครู(?!่)|นักเรียน)/, 'โรงเรียน'],
  [/(ตลาด|ร้าน|แผง|ลูกค้า)/, 'ตลาดและร้านค้า'],
  [/(โรงพยาบาล|หมอ|ผู้ป่วย|ห้องตรวจ)/, 'โรงพยาบาล'],
  [/(ห้องนอน|เตียง|ตื่น|หลับ|ฝัน)/, 'ห้องนอน'],
  [/(วัด|พระ|ทำบุญ|ศาลา)/, 'วัด'],
]
const FALLBACK_SCENES = ['ฉากเปิดเรื่อง', 'ฉากปมเรื่อง', 'ฉากจุดพลิก', 'ฉากจุดพีค', 'ฉากปิดเรื่อง']

export function repairScenes<T extends { say?: unknown; scene?: unknown }>(shots: T[], ending = ''): { shots: T[]; changed: boolean; distinct: number } {
  const n = shots.length
  if (n < 10 || !checkScenes(shots, ending).some((x) => x.code === 'scene_variety' || x.code === 'scene_code_name')) return { shots, changed: false, distinct: new Set(shots.map((s) => s.scene)).size }
  const says = shots.map((s) => String(s?.say ?? ''))
  // 1) ชื่อจากคีย์เวิร์ด: ช็อตที่ไม่เข้ากฎสืบทอดฉากก่อนหน้า (กันภาพกระพริบสลับไปมา) ช็อตแรกที่ไม่เข้ากฎใช้ฉากเปิด
  let prev = FALLBACK_SCENES[0]
  let names = says.map((say, i) => {
    const hit = SCENE_RULES.find(([re]) => re.test(say))
    // ช็อตสุดท้ายที่เป็นคำพูดจบเรื่อง ให้กลับไปฉากเปิด (callback ภาพ)
    if (hit) prev = hit[1]
    return i === 0 && !hit ? FALLBACK_SCENES[0] : prev
  })
  // 2) ถ้ากฎเดียวครองเกิน 45% หรือได้ฉากน้อยเกินไป แบ่งตามช่วงเรื่อง (เปิด/ปม/พลิก/พีค/ปิด) เพื่อให้ภาพเปลี่ยนตามจังหวะ
  const dist = (a: string[]) => { const m = new Map<string, number>(); a.forEach((x) => m.set(x, (m.get(x) ?? 0) + 1)); return m }
  const need = Math.max(4, Math.min(8, Math.ceil(n / 4)))
  let d = dist(names)
  if (d.size < need || Math.max(...d.values()) > n * 0.45) {
    const act = (i: number) => FALLBACK_SCENES[Math.min(FALLBACK_SCENES.length - 1, Math.floor((i / n) * FALLBACK_SCENES.length))]
    names = names.map((x, i) => (d.get(x)! > n * 0.3 ? `${x} · ${act(i)}` : x))
    d = dist(names)
  }
  // ช็อตสุดท้ายเรียกฉากเดียวกับช็อตแรก เพื่อปิดเรื่องย้อนภาพเปิด
  const out = shots.map((s, i) => ({ ...s, scene: i === n - 1 ? names[0] : names[i] }))
  return { shots: out, changed: true, distinct: new Set(out.map((s) => s.scene)).size }
}
