// ภาพทั้งเรื่องเป็น SVG ที่ DeepSeek วาดเอง: วาดชุดเล็กครั้งเดียว แล้วใช้ซ้ำข้ามช็อต (คุมงบ 1,000 Neurons)
import { cleanSvg } from './svg-art'

export const MAX_BG = 5
export const MAX_ACTOR = 3
export const VECTOR_MAX_TOKENS = 5000 // ≈ 545 Neurons ฝั่ง output
export const VECTOR_SVG_MAX = 2400

export interface VectorShot { bg: string; actors: string[] }
export interface VectorPlan { art: Record<string, string>; shots: VectorShot[] }

export function buildVectorMessages(lines: string[]) {
  return [
    { role: 'system', content: `You are the only illustrator of a vertical video. Reply with JSON only:
{"art":{"bg1":"<svg>","a1":"<svg>"},"shots":[{"bg":"bg1","actors":["a1"]}]}
Rules: up to ${MAX_BG} backgrounds (viewBox="0 0 108 192") and ${MAX_ACTOR} characters or key objects (viewBox="0 0 60 100", transparent).
Flat vector, one consistent palette, each SVG under 1200 characters. Allowed: g,path,circle,ellipse,rect,polygon,polyline,line,gradients. No text, images, style, filters.
"shots" has exactly one entry per input line, in order, at most 2 actors each.` },
    { role: 'user', content: lines.map((l, i) => `${i + 1}. ${l}`).join('\n') },
  ]
}

/** ตรวจคำตอบ: SVG ที่ไม่ผ่านถูกทิ้ง ช็อตที่อ้างของหายจะใช้พื้นหลังก่อนหน้า */
export function parseVectorPlan(text: string, count: number): VectorPlan {
  const raw = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))
  const art: Record<string, string> = {}
  for (const [id, svg] of Object.entries(raw.art ?? {})) {
    if (!/^(bg|a)\d$/.test(id)) continue
    const clean = cleanSvg(svg, VECTOR_SVG_MAX)
    if (clean) art[id] = clean
  }
  let last = Object.keys(art).find((k) => k.startsWith('bg'))
  if (!last) throw new Error('DeepSeek ไม่ได้ส่งพื้นหลังที่ใช้ได้')
  const shots = Array.from({ length: count }, (_, i) => {
    const s = raw.shots?.[i] ?? {}
    if (typeof s.bg === 'string' && s.bg.startsWith('bg') && art[s.bg]) last = s.bg
    const actors = (Array.isArray(s.actors) ? s.actors : []).filter((a: string) => a?.startsWith?.('a') && art[a]).slice(0, 2)
    return { bg: last!, actors }
  })
  return { art, shots }
}
