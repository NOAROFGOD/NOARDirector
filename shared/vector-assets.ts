// วาด SVG ทีละชิ้น (พื้นหลัง/ตัวละคร/วัตถุ) แทนการขอทั้งเรื่องในคำตอบเดียว:
//   - prompt สั้น (ถูก), max_tokens ต่อชิ้นจำกัด → reasoning หรือ SVG ยาวชิ้นหนึ่งกินงบทั้งเรื่องไม่ได้
//   - ภาพทุกชิ้นมาจาก AI เท่านั้น ไม่มีโค้ดวาดแทน: ชิ้นที่ล้มจะถูกสั่งวาดใหม่ด้วยโหมดง่ายขึ้น
import { cleanSvg } from './svg-art'
import { presetArtGuide } from './style-presets'
import type { OutputG } from './pipeline'
import { VECTOR_SVG_MAX, validViewBox } from './vector-scenes'

export interface AssetSpec { id: string; kind: 'bg' | 'char' | 'prop'; brief: string }

const MAX_ASSETS = 12

/** รายการที่ต้องวาด เรียงตามความสำคัญ: พื้นหลัง → ตัวละครหลัก → ท่าอื่น → วัตถุ */
export function listAssets(g: OutputG): AssetSpec[] {
  const out: AssetSpec[] = []
  const bgSeen = new Set<string>()
  for (const l of g.g1.locations ?? []) {
    if (!l.bg || bgSeen.has(l.bg)) continue
    bgSeen.add(l.bg)
    out.push({ id: l.bg, kind: 'bg', brief: `Place: ${l.name}. Must show: ${l.mustShow ?? ''}. Light: ${l.light ?? ''}. People: ${l.people ?? ''}` })
  }
  const drawn = new Map((g.assets ?? []).map((a) => [a.id, a.draw]))
  // Character Bible มีตัวละครแต่ผู้กำกับไม่ได้เขียนบรรทัด A → วาด a1, a2.. จาก Bible เอง (กันตัวละครหาย)
  g.g2.slice(0, 4).forEach((c, i) => { const id = `a${i + 1}`; if (!drawn.has(id)) drawn.set(id, [c.name, c.role, c.look].filter(Boolean).join(' · ')) })
  const used = new Set(g.g3g4.flatMap((s) => (s as { assets?: string[] }).assets ?? []))
  const rank = (id: string) => (/^a\d$/.test(id) ? 0 : /^a\d\d$/.test(id) ? 1 : 2)
  const ids = [...drawn.keys()].filter((id) => /^(a|p)\d+$/.test(id)).sort((x, y) => rank(x) - rank(y) || Number(used.has(y)) - Number(used.has(x)))
  for (const id of ids) {
    const base = id.replace(/^a(\d)\d$/, 'a$1')
    const idx = Number(base.slice(1)) - 1
    const c = base.startsWith('a') ? g.g2[idx] : undefined
    const bible = c ? ` Character bible: ${[c.name, c.species, c.age, c.bodyShape, c.height, c.face, c.hair, c.outfit, (c.accessories ?? []).join('/'), (c.mainColors ?? []).join('/'), c.silhouette].filter(Boolean).join('; ')}.` : ''
    out.push({ id, kind: id.startsWith('a') ? 'char' : 'prop', brief: `${drawn.get(id)}.${bible}` })
  }
  return out.slice(0, MAX_ASSETS)
}

/** simple=true: รอบลองซ้ำ ใช้รูปทรงน้อยลง สั้นลง เพื่อให้จบก่อนถูกตัด */
export function buildAssetMessages(g: OutputG, a: AssetSpec, guide = '', simple = false) {
  const g1 = g.g1
  const canvas = a.kind === 'bg' ? 'viewBox="0 0 108 192" (full-bleed background)' : 'viewBox="0 0 60 100" (transparent, subject centred)'
  const kindRule = a.kind === 'bg'
    ? 'Three depth layers (far haze, middle = the place\'s must-show objects, foreground = one dark shape on ONE side edge). One light source with a radialGradient glow. Ground plane with perspective lines. KEEP the centre x20-88 y47-131 calm and low-contrast (characters stand there); y131-192 dark and calm (captions); sky y0-48 calm. Recognisable at a glance as that place.'
    : a.kind === 'char'
      ? 'FULL BODY from head to feet, centred, feet near y=94: head, eyes + brows + mouth showing the emotion, torso, two arms with hands, two legs with shoes, outfit and accessories from the brief. Bold silhouette, darker outline shade, one shadow tone. If the brief says it is an object or animal, draw that, not a human.'
      : 'ONE clear object (or a group of 4-7 overlapping figures) filling the box, flat colours, one shadow plane, one highlight, soft ground shadow. It must look like the thing described, not a generic box.'
  return [
    { role: 'system', content: `You draw ONE SVG asset for a vertical cartoon video. Reply with the <svg>...</svg> on ONE line and NOTHING else: no markdown, no explanation. Do not deliberate; start drawing.
Canvas: ${canvas}. Allowed elements: svg, defs, linearGradient, radialGradient, stop, g, path, circle, ellipse, rect, polygon, polyline, line. No text, image, style, filter, mask, clipPath or use. Colours as #rrggbb.
Look: ${g1.visualStyle ?? ''}. Palette: ${(g1.colorPalette ?? []).join(', ')}. Lighting: ${g1.lightingDirection ?? ''}. ${presetArtGuide(g1.stylePreset)}
${simple ? 'Craft: SIMPLE and FAST. 12-22 bold flat shapes, at most 2200 characters in total, one dominant focal point, no gradients except one. Finish the whole svg.' : 'Craft: 25-50 meaningful shapes, at most 4500 characters in total. Layered flat shapes with curves, one dominant focal point, readable at phone size. No stray strokes, no rows of identical rectangles.'}
${kindRule}${guide ? `\n${guide}` : ''}` },
    { role: 'user', content: `Asset id: ${a.id}\n${a.brief}\nTitle: ${g1.title}` },
  ]
}

/** ดึง <svg> ชิ้นแรกจากคำตอบ (ตัด ```, คำอธิบาย) แล้วผ่าน sanitizer + ตรวจสัดส่วน */
export function parseAsset(text: string, id: string): string | null {
  const m = text.match(/<svg[\s\S]*?<\/svg>/i)
  if (!m) return null
  const clean = cleanSvg(m[0], VECTOR_SVG_MAX)
  return clean && validViewBox(id, clean) ? clean : null
}
