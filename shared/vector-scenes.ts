// ภาพทั้งเรื่องเป็น SVG ที่ DeepSeek วาดเอง: วาดชุดเล็กครั้งเดียว แล้วใช้ซ้ำข้ามช็อต (คุมงบ 1,000 Neurons)
import { cleanSvg } from './svg-art'
import { outputGText, type OutputG } from './pipeline'

export const VECTOR_MAX_TOKENS = 200000 // ไม่จำกัดเอง ให้ allot() ตัดตามงบ Neurons ที่เหลือ
export const VECTOR_SVG_MAX = 100000 // กันข้อมูลผิดปกติเท่านั้น

export const CAMS = ['still', 'in', 'out', 'left', 'right', 'up', 'down', 'shake', 'tilt', 'close'] as const
export interface VectorShot { bg: string; actors: string[]; cam: string; fx?: string; hud?: string; label?: string }
export interface VectorPlan { art: Record<string, string>; shots: VectorShot[] }

export function buildVectorMessages(g: OutputG) {
  return [
    { role: 'system', content: `You are the only illustrator and visual director of a vertical video. Artistic freedom only inside the production package: one consistent style that fits G1.
Reply with JSON only, "shots" FIRST, then "art":
{"shots":[{"bg":"bg1","actors":["a1"],"cam":"in","fx":"fx1","hud":"hud1","label":"..."}],"art":{"bg1":"<svg>","a1":"<svg>"}}
Ids: bg# backgrounds, fx# effects, hud# HUD (all viewBox="0 0 108 192", fx/hud transparent), a# characters or objects (viewBox="0 0 60 100", transparent).
"shots" has exactly one entry per SHOTS line, in order. Follow each line\'s scene and the CHARACTERS list. Never rewrite narration, add characters or invent facts. "cam" is one of ${CAMS.join(',')}; "label" is optional Thai HUD text.
Art direction:
- Layer every bg: far, middle, foreground; gradients for depth; one clear light source; the place must read instantly.
- Draw each character from one base design; for new poses or emotions add more a# ids reusing the same face, hair, outfit, colors and proportions. Cute style: head 35-40% of height; semi-real: 22-26%. Shade and highlight, never icon-like.
- Do not repeat one pose and layout in every shot.
- cam has meaning: in=focus, out=reveal, left/right=follow, shake=impact only, close=detail.
- hud/label never shows numbers that are not in the narration.
SVG elements: g,path,circle,ellipse,rect,polygon,polyline,line,gradients. No text, images, style or filters.
Your whole reply must fit about 25000 tokens; define the most important art first.` },
    { role: 'user', content: outputGText(g) },
  ]
}

/** ตรวจคำตอบ: SVG ที่ไม่ผ่านถูกทิ้ง ช็อตที่อ้างของหายจะใช้พื้นหลังก่อนหน้า */
export function parseVectorPlan(text: string, count: number): VectorPlan {
  // อ่านทีละชิ้น: ถ้าคำตอบถูกตัดเพราะงบหมด ชิ้นที่ครบแล้วยังใช้ได้
  const str = (x: string) => { try { return JSON.parse(x) } catch { return null } }
  const raw = { shots: [...text.matchAll(/\{[^{}<]*"bg"\s*:\s*"bg\d+"[^{}<]*\}/g)].map((m) => str(m[0])) }
  const art: Record<string, string> = {}
  for (const [, id, body] of text.matchAll(/"((?:bg|a|fx|hud)\d+)"\s*:\s*("<svg(?:[^"\\]|\\.)*")/g)) {
    const clean = cleanSvg(str(body), VECTOR_SVG_MAX)
    if (clean) art[id] = clean
  }
  let last = Object.keys(art).find((k) => k.startsWith('bg'))
  if (!last) throw new Error('DeepSeek ไม่ได้ส่งพื้นหลังที่ใช้ได้')
  const shots = Array.from({ length: count }, (_, i) => {
    const s = raw.shots?.[i] ?? {}
    if (typeof s.bg === 'string' && s.bg.startsWith('bg') && art[s.bg]) last = s.bg
    const actors: string[] = (Array.isArray(s.actors) ? s.actors : []).filter((a: string) => a?.startsWith?.('a') && art[a])
    const pick = (id: unknown, kind: string) => (typeof id === 'string' && id.startsWith(kind) && art[id] ? id : undefined)
    return {
      bg: last!, actors,
      cam: CAMS.includes(s.cam) ? s.cam : 'in',
      fx: pick(s.fx, 'fx'), hud: pick(s.hud, 'hud'),
      label: typeof s.label === 'string' ? s.label.trim() : undefined,
    }
  })
  return { art, shots }
}
