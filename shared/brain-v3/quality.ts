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
