// ตัดบรรทัดภาษาไทยให้ไม่ขาดกลางคำ (0 Neurons)
// เหตุ: Intl.Segmenter ภาษาไทยแตกคำประสมและชื่อเป็นท่อนเล็กๆ ("สวย|หรู", "นายก|ล่อง", "โปร|โม|ชั่น")
// เดิมโค้ดตัดบรรทัดที่ขอบคำใดก็ได้เมื่อเต็ม จึงได้ "สวย | หรู" และตัดกลางเครื่องหมายคำพูด
// ที่นี่ให้คะแนนจุดตัด: ช่องว่าง/เครื่องหมายวรรคตอน (ดีที่สุด) < หน้าคำเชื่อม (ที่ ว่า แต่ และ ...) < ขอบคำทั่วไป (ท้ายสุด)
// ห้ามตัดก่อนสระ/วรรณยุกต์ที่ต้องตามพยัญชนะ, หลังสระหน้า (เ แ โ ใ ไ), ในชื่อที่ระบุไว้ และในเครื่องหมายคำพูด
// ต้องตรงกับ thaiWrap() ใน public/engine/player.js

export const FUNC_WORDS = new Set(['ที่', 'ว่า', 'แต่', 'และ', 'แล้ว', 'ก็', 'จน', 'ซึ่ง', 'เพราะ', 'ถ้า', 'เมื่อ', 'ใน', 'กับ', 'ของ', 'จาก', 'เหมือน', 'เป็น', 'ให้', 'โดย', 'หรือ', 'ไป', 'มา', 'อยู่', 'กำลัง', 'จะ', 'ได้', 'ไม่', 'ยัง', 'ทั้ง', 'ทุก', 'ก่อน', 'หลัง', 'ตอน', 'จนกว่า', 'ทั้งที่', 'แม้'])
const vis = (s: string) => s.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, '').length
const FOLLOW = /^[\u0E30\u0E32\u0E33\u0E31\u0E34-\u0E3A\u0E47-\u0E4E\u0E2F\u0E46]/ // สระ/วรรณยุกต์ที่ห้ามขึ้นต้นบรรทัด
const LEAD_VOWEL = /[\u0E40-\u0E44]$/ // เ แ โ ใ ไ ห้ามอยู่ท้ายบรรทัด
const OPENERS = /^["“‘(\[「]/
const CLOSERS = /["”’)\]」,.!?…]$/

export function thaiTokens(text: string): string[] {
  const Seg = typeof Intl !== 'undefined' ? (Intl as any).Segmenter : undefined
  if (Seg) return Array.from(new Seg('th', { granularity: 'word' }).segment(text), (x: any) => x.segment as string)
  return text.split(/(\s+)/).filter(Boolean)
}

/** คะแนนการตัดระหว่าง tokens[b-1] กับ tokens[b] (น้อย = ดี, 99 = ห้ามตัด) */
function breakPenalty(prev: string, next: string, inQuote: boolean, inName: boolean): number {
  if (inName) return 99
  if (FOLLOW.test(next) || LEAD_VOWEL.test(prev)) return 99
  let p = 5
  if (/\s$/.test(prev) || /^\s/.test(next) || CLOSERS.test(prev.trim()) || OPENERS.test(next)) p = 0
  else if (FUNC_WORDS.has(next)) p = 1
  // ท่อนสั้น 1-2 ตัวอักษรที่ไม่ใช่คำเชื่อม มักเป็นเศษของคำที่ Segmenter แตก (โปร|โม|ชั่น) ไม่ควรตัดตรงนี้
  else if (vis(prev) <= 2 || vis(next) <= 2) p += 3
  if (inQuote && p > 0) p += 4
  return p
}

/**
 * แบ่งข้อความเป็นบรรทัดที่ fits(บรรทัด) เป็นจริงทุกบรรทัด โดยเลือกจุดตัดที่สวยที่สุด
 * fits = ฟังก์ชันวัดความกว้าง (พิกเซลใน player หรือจำนวนตัวอักษรที่มองเห็นใน director)
 * width = ความกว้างของข้อความ ใช้ให้คะแนนความสมดุลของบรรทัด protect = ชื่อที่ห้ามตัดกลาง
 */
export function thaiWrap(text: string, fits: (s: string) => boolean, width: (s: string) => number, maxWidth: number, protect: string[] = []): string[] {
  const tok = thaiTokens(text.replace(/\s+/g, ' ').trim())
  const m = tok.length
  if (!m) return []
  // ตำแหน่งตัวอักษรของแต่ละ token เพื่อรู้ว่าอยู่ในชื่อที่ป้องกันหรือในเครื่องหมายคำพูดหรือไม่
  const starts: number[] = []
  let at = 0
  for (const t of tok) { starts.push(at); at += t.length }
  const full = tok.join('')
  const nameSpans = protect.filter((p) => p.length > 1).flatMap((p) => { const out: [number, number][] = []; for (let i = full.indexOf(p); i >= 0; i = full.indexOf(p, i + p.length)) out.push([i, i + p.length]); return out })
  const quoteAt = (pos: number) => (full.slice(0, pos).match(/["“”]/g) ?? []).length % 2 === 1 // ภายในเครื่องหมายคำพูดคู่
  const pen = (b: number) => {
    if (b <= 0 || b >= m) return 0
    const pos = starts[b]
    const inName = nameSpans.some(([s, e]) => pos > s && pos < e)
    return breakPenalty(tok[b - 1], tok[b], quoteAt(pos), inName)
  }
  const seg = (i: number, j: number) => tok.slice(i, j).join('').trim()
  const INF = 1e9
  const best: number[] = Array(m + 1).fill(INF), from: number[] = Array(m + 1).fill(0)
  best[0] = 0
  for (let j = 1; j <= m; j++) {
    for (let i = j - 1; i >= 0; i--) {
      const s = seg(i, j)
      if (!s) continue
      if (!fits(s) && j - i > 1) break // ยาวเกินแล้ว ขยายไปทางซ้ายอีกก็ยาวขึ้นเท่านั้น
      if (best[i] >= INF) continue
      const last = j === m
      const cut = last ? 0 : pen(j)
      if (cut >= 99) continue
      // บรรทัดสั้นเกินไปที่ไม่ใช่บรรทัดสุดท้ายดูแปลก (เช่น เหลือ 1-2 พยางค์) และทุกบรรทัดมีต้นทุนคงที่
      const fill = Math.max(0, 1 - width(s) / maxWidth)
      const cost = best[i] + 3 + cut + (last ? fill * fill : fill * fill * 8)
      if (cost < best[j]) { best[j] = cost; from[j] = i }
    }
  }
  if (best[m] >= INF) { // ไม่มีทางตัดสวย (เช่น คำเดียวยาว) ตัดตามความกว้างตรงๆ
    const out: string[] = []
    let line = ''
    for (const t of tok) { if (line && !fits(line + t)) { out.push(line.trim()); line = t.trimStart() } else line += t }
    if (line.trim()) out.push(line.trim())
    return out
  }
  const out: string[] = []
  for (let j = m; j > 0; j = from[j]) out.unshift(seg(from[j], j))
  return out.filter(Boolean)
}
