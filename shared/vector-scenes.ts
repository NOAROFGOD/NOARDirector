// ภาพทั้งเรื่องเป็น SVG ที่ DeepSeek วาดเอง: วาดชุดเล็กครั้งเดียว แล้วใช้ซ้ำข้ามช็อต (คุมงบ 1,000 Neurons)
import { cleanSvg } from './svg-art'
import { outputGText, type OutputG } from './pipeline'

export const VECTOR_MAX_TOKENS = 200000 // ไม่จำกัดเอง ให้ allot() ตัดตามงบ Neurons ที่เหลือ
export const VECTOR_SVG_MAX = 100000 // กันข้อมูลผิดปกติเท่านั้น

const FALLBACK_BG = '<svg xmlns="http://www.w3.org/2000/svg" width="108" height="192" viewBox="0 0 108 192"><rect width="108" height="192" fill="#1b2140"/><ellipse cx="54" cy="140" rx="80" ry="24" fill="#2a3158"/></svg>'
export const CAMS = ['still', 'in', 'out', 'left', 'right', 'up', 'down', 'shake', 'tilt', 'close'] as const
export const VTRANS = ['cut', 'fade', 'wipe', 'dip'] as const
export interface VectorShot {
  bg: string; actors: string[]; cam: string; fx?: string; hud?: string; label?: string
  at?: number[] // ตำแหน่งแกน X ของตัวละครแต่ละตัว 0-1 (โค้ดเติมจาก shared/vector-direct.ts) ไม่ใส่ = เรียงเท่ากัน
  sub?: (typeof SUBS)[number] // สไตล์คำบรรยาย ไม่ใส่ = plain
  card?: VectorCard // การ์ดข้อมูล (แสดงแทนป้าย/HUD ของช็อตนั้น)
  trans?: (typeof VTRANS)[number] // ทรานซิชันเข้าช็อตนี้ ไม่ใส่ = ตัดตรง
  size?: 'wide' | 'mid' | 'close' // ระยะภาพ (โค้ดเติมจาก shared/vector-direct.ts) ไม่ใส่ = wide
}
export const SUBS = ['plain', 'red_pill', 'yellow_text'] as const
export const CARDS = ['text', 'bignumber', 'list', 'end_card'] as const
export interface VectorCard { type: (typeof CARDS)[number]; title: string; items?: string[] }
export interface VectorPlan { art: Record<string, string>; shots: VectorShot[] }

export function buildVectorMessages(g: OutputG, guide = '') {
  return [
    { role: 'system', content: `You are the only illustrator and visual director of a vertical video. Artistic freedom only inside the production package: one consistent style that fits G1.
Reply with JSON only, "shots" FIRST, then "art":
{"shots":[{"bg":"bg1","actors":["a1"],"cam":"in","fx":"fx1","hud":"hud1","label":"..."}],"art":{"bg1":"<svg>","a1":"<svg>"}}
Ids: bg# backgrounds, fx# effects, hud# HUD (all viewBox="0 0 108 192", fx/hud transparent), a# characters (viewBox="0 0 60 100", transparent), p# handheld or close-up objects such as a newspaper or book (same viewBox, object fills the box). Map G2 Character IDs in order to stable a# IDs (C1=a1, C2=a2, etc.); never swap identity. List p# in "actors" after the characters.
"shots" has exactly one entry per G4 shot, in order; use each G4 scene, action, composition, lighting and camera intent. Follow G1-G6 as the binding production brief. Use G2 Character IDs consistently; G3 narration is immutable and G4 is the shot-by-shot visual plan. Follow each shot scene and character list. Never rewrite narration, add characters or invent facts. "cam" is one of ${CAMS.join(',')}; "label" is optional Thai HUD text.
Art direction:
- Layer every bg: far, middle, foreground; gradients for depth; one clear light source; the place must read instantly. At least 30 shapes per bg. Keep the bottom 30% calm and dark: captions sit there.
- Every a# is a FULL BODY, head to feet, with two arms, hands, two legs and shoes, at least 25 shapes. Never a bust or a trapezoid torso. Pose and arms must act out the line.
- Draw one canonical full-body base asset per G2 character and reuse it across shots. If a different pose is essential, add a pose asset with the same base face, hair, outfit, colors, body proportions and silhouette; keep the stable character-to-a# mapping. Cute style: head 35-40% of height; semi-real: 22-26%. Shade and highlight, never icon-like.
- Do not repeat one pose and layout in every shot.
- Scenes: draw one bg# per distinct place in SHOTS (2-4 total). Never reuse one bg for different places.
Scene technique:
- Composition: one focal point, off-center; a large dark foreground shape at one side edge for depth; leading lines (floor, road, window light, shelves) pointing to the focus; negative space around the subject.
- Light: pick one direction per place; put shadow shapes on the far side, a thin rim highlight on the lit side, soft glow with radialGradient, haze between far and middle layers.
- Screen is 108x192: keep the key scenery between y=30 and y=135. The camera crops up to 1.65x, so add readable detail in several areas (each crop must still look composed).
- Choose ONE style from G1 and keep it: night room (deep violet-blue, warm lamp) | Thai rural night (stars, moon, sugar palms, rice field, wooden sala) | bright shop (saturated flat colors, big props, hard shadows) | dark cinematic (high contrast, spot light, few colors) | infographic (simple, clean shapes) | otherwise your own from G1.
Effects (fx#), match the line:
- particles (rain of dots, dust, embers, snow, fireflies): ONLY filled <circle>, 20-40 of varied size and opacity. The player makes these drift downward.
- light or impact (rays, speed lines, flash, fog, vignette): paths/polygons with gradients. The player holds these still and pulses them.
- Never stray lines or empty rings. Keep the face area clear.
HUD (hud#), a drawn graphic around the subject, at least 4 shapes, never a plain box:
- target brackets, marker circle, scan lines, camera-record corners with a red dot, warning stripes, taped paper scrap, map pin.
- No letters or digits (the player adds the text from "label"). Keep y=14..30 (label) and y=140..175 (captions) empty.
- fx#/hud#: only when the line truly needs them. Draw at most 4 distinct fx and 3 distinct hud for the whole video and REUSE the same id across shots. Leave "fx"/"hud" out of shots that do not need them. A hud that is only a blank bar is useless: do not draw it.
- "label": only for the 4-6 key moments, 2-5 Thai words, never two shots in a row.
- cam has meaning: in=focus, out=reveal, left/right=follow, shake=impact only, close=detail.
- Creative freedom: you may propose special moments yourself (insert close-up, flashback in another palette, reveal) using bg/p#/cam, as long as the story and facts stay unchanged.
- "sub": caption style, "red_pill" for the punchline or peak, "yellow_text" for a key reply; omit otherwise. Use on at most a third of shots.
- "card" (optional, at most 1 per 4 shots): {"type":"text|bignumber|list|end_card","title":"Thai","items":["..."]}. Only words and numbers found in the narration, never a source or "verified" claim. end_card only on the last shot.
- hud/label never shows numbers that are not in the narration.
SVG elements: g,path,circle,ellipse,rect,polygon,polyline,line,gradients. No text, images, style or filters.
Your whole reply must fit about 25000 tokens; define the most important art first.${guide ? `\n${guide}` : ''}` },
    { role: 'user', content: outputGText(g) },
  ]
}

/** Extract the first complete JSON object without being confused by braces inside SVG strings. */
function completeJsonObject(source: string): any | null {
  const start = source.indexOf('{')
  if (start < 0) return null
  let depth = 0, quoted = false, escaped = false
  for (let i = start; i < source.length; i++) {
    const c = source[i]
    if (quoted) {
      if (escaped) escaped = false
      else if (c === '\\') escaped = true
      else if (c === '"') quoted = false
      continue
    }
    if (c === '"') quoted = true
    else if (c === '{') depth++
    else if (c === '}' && --depth === 0) {
      try { return JSON.parse(source.slice(start, i + 1)) } catch { return null }
    }
  }
  return null
}

/** Recover complete top-level SVG string values even if the model response was truncated. */
function recoverArt(source: string): Record<string, string> {
  const art: Record<string, string> = {}
  const re = /"((?:bg|a|p|fx|hud)\d+)"\s*:\s*("(?:\\.|[^"\\])*?")/g
  for (const [, id, encoded] of source.matchAll(re)) {
    if (Object.prototype.hasOwnProperty.call(art, id)) continue
    try {
      const svg = JSON.parse(encoded)
      const clean = cleanSvg(svg, VECTOR_SVG_MAX)
      if (clean) art[id] = clean
    } catch { /* incomplete SVG: skip only this asset */ }
  }
  return art
}

function validViewBox(id: string, svg: string): boolean {
  const m = svg.match(/viewBox="([^"]+)"/)
  if (!m) return false
  const [x, y, w, h] = m[1].trim().split(/[\s,]+/).map(Number)
  const ratio = /^(?:bg|fx|hud)/.test(id) ? 108 / 192 : 60 / 100
  // ยอมรับสเกลอื่นที่สัดส่วนเดียวกัน (เช่น 1080x1920) เพราะตัวเล่นยืดตามกรอบอยู่แล้ว
  return x === 0 && y === 0 && w > 0 && h > 0 && Math.abs(w / h - ratio) < 0.01
}

/** Validate and recover a VectorPlan. Complete assets survive a truncated response. */
export function parseVectorPlan(text: string, count: number): VectorPlan {
  const parsed = completeJsonObject(text)
  const art = recoverArt(text)
  if (parsed?.art && typeof parsed.art === 'object') {
    for (const [id, svg] of Object.entries(parsed.art as Record<string, unknown>)) {
      if (Object.prototype.hasOwnProperty.call(art, id)) continue
      const clean = cleanSvg(svg, VECTOR_SVG_MAX)
      if (clean) art[id] = clean
    }
  }
  for (const [id, svg] of Object.entries(art)) if (!validViewBox(id, svg)) delete art[id]

  let rawShots: any[] = Array.isArray(parsed?.shots) ? parsed.shots : []
  if (!rawShots.length) {
    // Fallback for interrupted JSON: recover individually completed shot objects.
    const section = text.match(/"shots"\s*:\s*\[([\s\S]*?)(?:\]\s*,\s*"art"|$)/)?.[1] ?? ''
    rawShots = [...section.matchAll(/\{[^{}]*\}/g)].flatMap((m) => {
      try { const x = JSON.parse(m[0]); return x && typeof x === 'object' ? [x] : [] } catch { return [] }
    })
  }
  const bgIds = Object.keys(art).filter((k) => /^bg\d+$/.test(k))
  // ตัวละครผ่านแต่พื้นหลังเสียหมด: เก็บตัวละครไว้ ใช้พื้นหลังสำรอง แทนการทิ้งทั้งเรื่อง
  if (!bgIds.length && Object.keys(art).some((k) => /^a\d+$/.test(k))) {
    art.bg0 = FALLBACK_BG
    bgIds.push('bg0')
  }
  if (!bgIds.length) throw new Error('DeepSeek ไม่ได้ส่งพื้นหลัง SVG ที่ผ่านการตรวจสอบ')
  let last = bgIds[0]
  const shots = Array.from({ length: count }, (_, i) => {
    const s = rawShots[i] ?? {}
    if (typeof s.bg === 'string' && /^bg\d+$/.test(s.bg) && art[s.bg]) last = s.bg
    const actors: string[] = Array.isArray(s.actors)
      ? s.actors.filter((a: unknown) => typeof a === 'string' && /^(?:a|p)\d+$/.test(a) && !!art[a]).slice(0, 6)
      : []
    const pick = (id: unknown, kind: string) => typeof id === 'string' && new RegExp(`^${kind}\\d+$`).test(id) && art[id] ? id : undefined
    const cam = CAMS.includes(s.cam) ? s.cam : 'still'
    const label = typeof s.label === 'string' ? s.label.trim().slice(0, 80) : undefined
    const str = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '')
    const title = str(s.card?.title, 60)
    const items: string[] = Array.isArray(s.card?.items) ? s.card.items.map((x: unknown) => str(x, 40)).filter(Boolean).slice(0, 3) : []
    const card: VectorCard | undefined = title && CARDS.includes(s.card.type) && (s.card.type !== 'end_card' || i === count - 1)
      ? { type: s.card.type, title, ...(items.length ? { items } : {}) }
      : undefined
    return {
      bg: last, actors, cam,
      ...(SUBS.includes(s.sub) && s.sub !== 'plain' ? { sub: s.sub as VectorShot['sub'] } : {}),
      ...(card ? { card } : {}),
      ...(pick(s.fx, 'fx') ? { fx: pick(s.fx, 'fx') } : {}),
      ...(pick(s.hud, 'hud') ? { hud: pick(s.hud, 'hud') } : {}),
      ...(label ? { label } : {}),
    }
  })
  return { art, shots }
}
