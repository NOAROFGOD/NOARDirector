// ภาพทั้งเรื่องเป็น SVG ที่ DeepSeek วาดเอง: วาดชุดเล็กครั้งเดียว แล้วใช้ซ้ำข้ามช็อต (คุมงบ 1,000 Neurons)
import { cleanSvg } from './svg-art'
import { presetArtGuide } from './style-presets'
import { outputGText, proceduralBg, type OutputG } from './pipeline'

export const VECTOR_MAX_TOKENS = 200000 // ไม่จำกัดเอง ให้ allot() ตัดตามงบ Neurons ที่เหลือ
export const VECTOR_SVG_MAX = 100000 // กันข้อมูลผิดปกติเท่านั้น

const FALLBACK_BG = '<svg xmlns="http://www.w3.org/2000/svg" width="108" height="192" viewBox="0 0 108 192"><rect width="108" height="192" fill="#1b2140"/><ellipse cx="54" cy="140" rx="80" ry="24" fill="#2a3158"/></svg>'
export const CAMS = ['still', 'in', 'out', 'left', 'right', 'up', 'down', 'shake', 'tilt', 'close'] as const
export const VTRANS = ['cut', 'fade', 'wipe', 'dip'] as const
export interface VectorShot {
  bg: string; actors: string[]; cam: string; fx?: string; hud?: string; label?: string
  at?: number[] // ตำแหน่งแกน X ของตัวละครแต่ละตัว 0-1 (โค้ดเติมจาก shared/vector-direct.ts) ไม่ใส่ = เรียงเท่ากัน
  sub?: (typeof SUBS)[number] // สไตล์คำบรรยาย ไม่ใส่ = plain
  hl?: string // คำในบทที่ไฮไลต์ในซับ (ใช้คู่กับ sub)
  card?: VectorCard // การ์ดข้อมูล (แสดงแทนป้าย/HUD ของช็อตนั้น)
  trans?: (typeof VTRANS)[number] // ทรานซิชันเข้าช็อตนี้ ไม่ใส่ = ตัดตรง
  size?: 'wide' | 'mid' | 'close' // ระยะภาพ (โค้ดเติมจาก shared/vector-direct.ts) ไม่ใส่ = wide
}
export const SUBS = ['plain', 'red_pill', 'yellow_text'] as const
export const CARDS = ['text', 'bignumber', 'list', 'checklist', 'chip', 'stamp', 'bubble', 'bar', 'end_card'] as const
export interface VectorCard { type: (typeof CARDS)[number]; title: string; items?: string[] }
export interface VectorPlan { art: Record<string, string>; shots: VectorShot[] }

export function buildVectorMessages(g: OutputG, guide = '') {
  const places = g.g1.locations?.length ?? 0
  return [
    { role: 'system', content: `You are the only illustrator and visual director of a vertical 9:16 video. Style freedom exists only inside the production package: pick ONE look that fits G1 (visualStyle, colorPalette, lighting) and keep it for every asset.
Reply with JSON only, "shots" FIRST, then "art":
{"shots":[{"bg":"bg1","actors":["a1"],"cam":"in","fx":"fx1","hud":"hud1","label":"..."}],"art":{"bg1":"<svg>","a1":"<svg>"}}
Ids: bg# backgrounds, fx# effects, hud# HUD (viewBox="0 0 108 192", fx/hud transparent), a# characters (viewBox="0 0 60 100", transparent), p# objects or groups (same viewBox, object fills the box). Map G2 Character IDs in order to stable a# IDs (C1=a1, C2=a2); never swap identity. List p# in "actors" after the characters.
"shots" has exactly one entry per G4 shot, in order. Follow G1-G6 as the binding brief; G3 narration is immutable, never add characters or facts. "cam" is one of ${CAMS.join(',')}; "label" is optional Thai text.
THE DIRECTOR'S DRAFT IS BINDING: draw every id in G4.assets exactly as described (same identity across a1, a11, a12), and give each shot the actors listed in its G4 "assets".
PLACES (most important): G1.locations lists ${places || 'the'} places, each with a fixed bg id. Draw EVERY bg id listed, one per place, and put in each shot the "bg" written in its G4 entry (copy it exactly). Never reuse one bg for a different place. Each bg must be recognisable in one glance from its mustShow objects, and clearly different from the other places: a different dominant hue (at least 60 degrees apart), a different light direction, a different horizon. If people are listed, draw them into the bg (rows of simple figures, backs and heads, varied colours).
${presetArtGuide(g.g1.stylePreset)}PREMIUM ART DIRECTION — production quality, not placeholder icon art:
- Design one dominant focal point per asset. The eye must know where to look within 0.5 seconds at phone size. Use a clear silhouette, controlled contrast and intentional negative space.
- Build forms with layered shapes, curved paths, varied scale and selective detail. Avoid rows of generic rectangles, random circles, repeated decorative dots, flat empty gradients or clip-art symbols.
- Use a coherent palette: 3-5 dominant colours plus controlled light/shadow variants. Keep character identity colours fixed across poses; differentiate locations through architecture, props, horizon, atmosphere and lighting rather than hue alone.
- Give important forms a base colour, shadow plane, highlight plane and contact shadow. Use gradients sparingly but purposefully; use radial light, rim light and reflected light only where the scene supports them.
- Every asset must be composed for its final on-screen size, not merely fill the SVG canvas. Keep the subject readable when reduced to a small mobile preview. No stray strokes, tangencies, accidental overlaps or tiny decorative noise.
- A character pose must communicate a distinct verb and emotion. Hands must interact with the prop when the action requires it. Faces need readable brows, eyes, mouth and direction of gaze; preserve the same face, hair, outfit and proportions across poses.
BACKGROUND CRAFT (viewBox 108x192, shapes only):
- Three depth layers: far (muted, low contrast, haze), middle (the place's mustShow objects, crisp), foreground (one narrow dark shape on ONE side edge only, max 12% width). At least 40 meaningful shapes, not filler. One motivated light source with radialGradient glow, cast shadow and rim highlight on the lit side. A ground plane with perspective lines toward one vanishing point.
- Screen contract (the player puts things here): y 0-48 calm sky/ceiling, text cards appear there; the CHARACTERS STAND in the centre x 20-88, y 47-131, so keep that area low-contrast and uncluttered and place the big set pieces at the left and right thirds or far behind; y 131-192 is a calm dark floor because captions sit there. The camera crops up to 1.65x, so put a readable detail in each third.
CHARACTERS: a# is a FULL BODY, head to feet, two arms with hands, two legs with shoes, at least 25 shapes; never a bust. Obey G2 species: a person is a person; an object or symbol character (ballot card, sign, machine) is that object with a face, arms and legs, never a generic human. Bold silhouette readable at small size, darker outline shade, eyes + brows + mouth that show emotion; identical face, hair, outfit and colours across the poses of one character. Cute style: head 35-40% of height; semi-real: 22-26%. For the main character draw at least 3 poses that act out the story (a1 standing, a11, a12, a13 e.g. riding, handing over, pointing, looking at a phone, side view) and NEVER use the same pose in more than 2 shots in a row. If the story revolves around a vehicle or tool it must be visible in a pose.
OBJECTS (p#): one clear object (or one crowd group of 4-7 overlapping figures) filling the box, flat colour, soft shadow underneath, readable as a close-up insert. Draw every p# the draft lists; it must look like the thing in the description, not a generic box.
EFFECTS: fx# only when the line truly needs them, at most 3 distinct fx and 2 distinct hud for the whole video and REUSE the same id. Particles (dust, rain, embers, snow): ONLY filled <circle>, 20-40, varied size and opacity; use rain-like dots only for rain or snow lines. Light or impact (rays, speed lines, flash, fog): paths/polygons with gradients. HUD = a drawn graphic (target brackets, marker circle, taped paper scrap, map pin, warning stripes), at least 4 shapes, never a plain box, no letters or digits, keep y 14-48 and y 131-192 empty. Never stray lines or empty rings.
SHOTS: cam has meaning: in=focus, out=reveal, left/right=follow, shake=impact only, close=detail, still=hold while reading. "label": only 3-4 key moments, 2-5 Thai words that ADD something (a verdict, a place tag), never a repeat of the narration and never two shots in a row. "sub": "red_pill" for the punchline or peak, "yellow_text" for a key reply, 3 to 6 shots. "hl": one short phrase copied exactly from that shot's narration. "card" is the main HUD on 5 to 9 shots, vary the types: {"type":T,"title":"Thai","items":[...]}: chip = time/place tag, stamp = verdict word, bubble = a short line a character says (never just a name), bar = items "name:number", checklist, list, text, bignumber; end_card only on the last shot. Only words and numbers found in the narration, never a source or "verified" claim. You may add an insert close-up (p# alone) between character shots when the line is about an object.
SVG elements: g,path,circle,ellipse,rect,polygon,polyline,line,gradients. No text, images, style or filters. Every svg is a single line.
Your whole reply must fit about 22000 tokens. Write order inside "art": all bg# first, then a#, then p#, then fx#/hud#; make the places and the main character excellent before anything else.${guide ? `\n${guide}` : ''}` },
    { role: 'user', content: outputGText(g) },
  ]
}


export interface VisualFix { assetId: string; priority: 'critical' | 'high' | 'medium'; problem: string; instruction: string }
export interface VisualReview { score: number; issues: string[]; fixes: VisualFix[]; notes: string[] }

/** Muse reviews SVG source and the immutable production brief. This is a source/design audit, not a pixel-render screenshot review. */
export function buildMuseReviewMessages(g: OutputG, plan: VectorPlan) {
  const assets = Object.entries(plan.art).map(([id, svg]) => ({
    id,
    viewBox: svg.match(/viewBox="([^"]+)"/)?.[1] ?? '',
    shapeCount: (svg.match(/<(?:path|circle|ellipse|rect|polygon|polyline|line)\b/g) ?? []).length,
    gradientCount: (svg.match(/<(?:linearGradient|radialGradient)\b/g) ?? []).length,
    palette: [...new Set(svg.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [])].slice(0, 18),
    svgSourceExcerpt: svg.length <= 6500 ? svg : `${svg.slice(0, 3200)}<!-- middle source omitted for review -->${svg.slice(-3200)}`,
    sourceTruncated: svg.length > 6500,
  }))
  return [
    { role: 'system', content: `You are NOAR's senior visual supervisor and SVG art director. Audit the supplied production brief and SVG SOURCE CODE. Some SVG source excerpts may omit their middle section; use shapeCount, palette and gradients as supporting metadata. You are reviewing vector structure and design intent, NOT a raster screenshot; never claim to have seen pixels or rendered output. Prioritize visual quality: clear focal point, silhouette readability at phone size, foreground/midground/background depth, controlled palette, lighting direction, material cues, balanced negative space, character identity consistency across poses, and scene identity. Respect the supplied script and character bible. Do not invent story facts, text, characters, props, locations, or numbers. Return JSON only: {"score":0-100,"issues":["..."],"fixes":[{"assetId":"bg1","priority":"critical|high|medium","problem":"specific defect","instruction":"specific actionable SVG correction"}],"notes":["..."]}. Only list fixes for existing asset IDs. Maximum 8 fixes, sorted by priority. Do not request changes that conflict with the style preset, screen-safe areas, viewBox, or character bible. If an asset is already strong, do not invent a fix just to fill the list. Focus on defects with the largest visual impact.` },
    { role: 'user', content: JSON.stringify({ productionBrief: JSON.parse(outputGText(g)), shotMap: plan.shots.map((s, i) => ({ shot: i + 1, bg: s.bg, actors: s.actors, cam: s.cam, size: s.size, card: s.card?.type ?? null })), assets }) },
  ]
}

/** Build a bounded repair request containing only assets Muse identified as needing changes. */
export function buildVectorRepairMessages(g: OutputG, plan: VectorPlan, review: VisualReview) {
  const ids = [...new Set(review.fixes.map((f) => f.assetId))].filter((id) => !!plan.art[id] && plan.art[id].length <= 14000).slice(0, 3)
  const assets = Object.fromEntries(ids.map((id) => [id, plan.art[id]]))
  const fixes = review.fixes.filter((f) => ids.includes(f.assetId))
  return [
    { role: 'system', content: `You are DeepSeek V4.1 Flash 1214, NOAR's senior SVG production engineer. Repair ONLY the listed SVG assets. Return one compact JSON object only: {"art":{"assetId":"<complete single-line svg>"}}. Include only assets you actually changed; do not include unchanged assets. Keep exact asset IDs and viewBox ratios: bg/fx/hud = 108x192, character/prop = 60x100. Preserve the same character identity, face, hair, outfit, body proportions and palette across every pose. Preserve the selected style preset, scene identity, light direction, composition safe zones and story facts. Improve silhouette, depth, material definition, shape quality, focal hierarchy, contrast and clean geometry. Use only SVG tags/attributes already supported by the renderer: svg,g,path,circle,ellipse,rect,polygon,polyline,line,defs,linearGradient,radialGradient,stop. No text, images, filters, masks, clipPaths, scripts, external references, CSS or event handlers. Each SVG must be complete, valid, self-contained and on one line. Do not change narration, shot order, IDs, or story content. If a requested fix would break identity or scene continuity, preserve continuity and omit that asset from the patch.` },
    { role: 'user', content: JSON.stringify({ stylePreset: g.g1.stylePreset, colorPalette: g.g1.colorPalette, locations: g.g1.locations, characters: g.g2, fixes, originalAssets: assets }) },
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


export function parseVisualReview(source: string): VisualReview {
  const parsed = completeJsonObject(source)
  if (!parsed || typeof parsed !== 'object') return { score: 0, issues: ['Muse review response was not valid JSON'], fixes: [], notes: [] }
  const fixes: VisualFix[] = Array.isArray(parsed.fixes) ? parsed.fixes.flatMap((f: any) => {
    if (!f || typeof f.assetId !== 'string' || !/^(?:bg|a|p|fx|hud)\d+$/.test(f.assetId)) return []
    const priority = ['critical', 'high', 'medium'].includes(f.priority) ? f.priority : 'medium'
    const problem = typeof f.problem === 'string' ? f.problem.trim().slice(0, 240) : ''
    const instruction = typeof f.instruction === 'string' ? f.instruction.trim().slice(0, 500) : ''
    return problem && instruction ? [{ assetId: f.assetId, priority, problem, instruction } as VisualFix] : []
  }).slice(0, 8) : []
  const priorityRank = { critical: 0, high: 1, medium: 2 }
  fixes.sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority])
  return {
    score: Math.max(0, Math.min(100, Number(parsed.score) || 0)),
    issues: Array.isArray(parsed.issues) ? parsed.issues.filter((x: unknown) => typeof x === 'string').slice(0, 12).map((x: string) => x.slice(0, 240)) : [],
    fixes,
    notes: Array.isArray(parsed.notes) ? parsed.notes.filter((x: unknown) => typeof x === 'string').slice(0, 12).map((x: string) => x.slice(0, 240)) : [],
  }
}

/** Apply only valid, complete SVG replacements. Invalid patches never destroy the first-pass art. */
export function applyVisualPatch(plan: VectorPlan, source: string) {
  const parsed = completeJsonObject(source)
  const art = { ...plan.art }
  const changed: string[] = [], rejected: string[] = []
  if (!parsed?.art || typeof parsed.art !== 'object') return { vector: plan, changed, rejected: ['repair response has no art patch'] }
  for (const [id, raw] of Object.entries(parsed.art as Record<string, unknown>)) {
    if (!Object.prototype.hasOwnProperty.call(art, id)) { rejected.push(`${id}: unknown asset`); continue }
    const clean = cleanSvg(raw, VECTOR_SVG_MAX)
    if (!clean || !validViewBox(id, clean)) { rejected.push(`${id}: invalid SVG or viewBox`); continue }
    art[id] = clean
    changed.push(id)
  }
  return { vector: { ...plan, art }, changed, rejected }
}

/** Deterministic source-level audit complements Muse's semantic review. */
export function inspectVectorQuality(plan: VectorPlan, g: OutputG) {
  const issues: string[] = [], notes: string[] = []
  const shapeCount = (svg: string) => (svg.match(/<(?:path|circle|ellipse|rect|polygon|polyline|line)\b/g) ?? []).length
  const colors = (svg: string) => new Set(svg.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []).size
  const backgrounds = (g.g1.locations ?? []).map((x) => x.bg)
  for (const id of backgrounds) if (!plan.art[id]) issues.push(`missing background asset ${id}`)
  for (const c of g.g2) { const id = `a${Number(c.id.replace(/^C/i, '')) || 1}`; if (!plan.art[id]) issues.push(`missing primary character asset ${id} for ${c.name}`) }
  if (plan.shots.length !== g.g3g4.length) issues.push(`shot count mismatch: ${plan.shots.length}/${g.g3g4.length}`)
  for (const [id, svg] of Object.entries(plan.art)) {
    const count = shapeCount(svg)
    if (/^bg\d+$/.test(id) && count < 24) issues.push(`${id} has low scene detail (${count} shapes)`)
    if (/^a\d+$/.test(id) && count < 18) issues.push(`${id} has low character detail (${count} shapes)`)
    if (/^p\d+$/.test(id) && count < 7) notes.push(`${id} may need more object detail (${count} shapes)`)
    if (/^bg\d+$/.test(id) && colors(svg) < 5) notes.push(`${id} has a narrow palette; check depth and contrast`)
    if (/^bg\d+$/.test(id) && !/<(?:linearGradient|radialGradient)\b/.test(svg)) notes.push(`${id} has no gradient lighting`)
  }
  const emptyShots = plan.shots.filter((s) => !s.actors.length).length
  if (plan.shots.length && emptyShots > plan.shots.length * 0.35) issues.push(`${emptyShots}/${plan.shots.length} shots have no visible actor or prop`)
  const missingRefs = plan.shots.flatMap((s, i) => [s.bg, ...s.actors].filter((id) => !plan.art[id]).map((id) => `shot ${i + 1} references missing ${id}`))
  issues.push(...missingRefs.slice(0, 12))
  const duplicates = new Map<string, string>()
  for (const [id, svg] of Object.entries(plan.art)) {
    const normalized = svg.replace(/\s+/g, '')
    const first = duplicates.get(normalized)
    if (first && ((/^bg/.test(id) && /^bg/.test(first)) || (/^a/.test(id) && /^a/.test(first)))) notes.push(`${id} duplicates ${first}; check scene/pose variety`)
    else duplicates.set(normalized, id)
  }
  const score = Math.max(0, 100 - issues.length * 9 - notes.length * 3)
  return { score, issues, notes }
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

export function validViewBox(id: string, svg: string): boolean {
  const m = svg.match(/viewBox="([^"]+)"/)
  if (!m) return false
  const [x, y, w, h] = m[1].trim().split(/[\s,]+/).map(Number)
  const ratio = /^(?:bg|fx|hud)/.test(id) ? 108 / 192 : 60 / 100
  // ยอมรับสเกลอื่นที่สัดส่วนเดียวกัน (เช่น 1080x1920) เพราะตัวเล่นยืดตามกรอบอยู่แล้ว
  return x === 0 && y === 0 && w > 0 && h > 0 && Math.abs(w / h - ratio) < 0.01
}

const str = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '')
function toCard(c: any, isLast: boolean): VectorCard | undefined {
  const title = str(c?.title, 60)
  const items: string[] = Array.isArray(c?.items) ? c.items.map((x: unknown) => str(x, 40)).filter(Boolean).slice(0, 4) : []
  return title && CARDS.includes(c.type) && (c.type !== 'end_card' || isLast) ? { type: c.type, title, ...(items.length ? { items } : {}) } : undefined
}

/** บังคับใช้ใบสั่งของ Master Director: พื้นหลังตามสถานที่ ภาพในช็อต การ์ด และซับ (ท่าที่ DeepSeek ไม่ได้วาด ถอยไปใช้ท่าหลักของตัวละครนั้น)
 *  scenes = bg ของแต่ละช็อตตามสถานที่ที่ Director เขียน (shotScenes) ถ้า DeepSeek วาด bg ของสถานที่ไหนไม่ครบ จะใช้พื้นหลังสำรองสีต่างกันแทน
 *  การเอาพื้นหลังของสถานที่อื่นมาแทน ซึ่งทำให้ฉากไม่ตรงบท */
export function applyDraft(plan: VectorPlan, draft: { assets?: string[]; card?: unknown; sub?: string; hl?: string }[], scenes: { bg: string; name: string }[] = []): VectorPlan {
  const art = { ...plan.art }
  const order: string[] = []
  scenes.forEach((sc) => { if (!order.includes(sc.bg)) order.push(sc.bg) })
  const shots = plan.shots.map((s, i) => {
    const d = draft[i] ?? {}
    const sc = scenes[i]
    if (sc && !art[sc.bg]) art[sc.bg] = proceduralBg(sc.name, order.indexOf(sc.bg))
    const bg = sc ? sc.bg : s.bg
    const actors = [...new Set((d.assets ?? []).map((id) => (art[id] ? id : id.replace(/^a(\d)\d$/, 'a$1'))).filter((id) => art[id]))]
    const card = toCard(d.card, i === plan.shots.length - 1)
    const sub = SUBS.find((x) => x === d.sub && x !== 'plain')
    return { ...s, bg, ...(actors.length ? { actors } : {}), ...(card ? { card } : {}), ...(sub ? { sub } : {}), ...(d.hl ? { hl: d.hl.slice(0, 24) } : {}) }
  })
  return { art, shots }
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
    const card = toCard(s.card, i === count - 1)
    const hl = str(s.hl, 24)
    return {
      bg: last, actors, cam,
      ...(SUBS.includes(s.sub) && s.sub !== 'plain' ? { sub: s.sub as VectorShot['sub'] } : {}),
      ...(card ? { card } : {}),
      ...(hl ? { hl } : {}),
      ...(pick(s.fx, 'fx') ? { fx: pick(s.fx, 'fx') } : {}),
      ...(pick(s.hud, 'hud') ? { hud: pick(s.hud, 'hud') } : {}),
      ...(label ? { label } : {}),
    }
  })
  return { art, shots }
}
