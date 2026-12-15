// SVG ที่ AI วาดเอง: สร้างใหม่จาก tag/attribute ที่อนุญาตเท่านั้น (ไม่มี script, ลิงก์, style, ข้อความ)
const TAGS = new Set(['svg', 'g', 'path', 'circle', 'ellipse', 'rect', 'polygon', 'polyline', 'line', 'defs', 'linearGradient', 'radialGradient', 'stop'])
const ATTRS = new Set(['viewBox', 'id', 'd', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'width', 'height', 'points', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'fill-opacity', 'stroke-opacity', 'transform', 'offset', 'stop-color', 'stop-opacity', 'gradientUnits', 'fill-rule'])
export const SVG_MAX = 2000
export const ART_MAX = 3
export const ART_SPOTS = ['left', 'right', 'center', 'top'] as const
export interface ShotArt { id: string; at: (typeof ART_SPOTS)[number] }

/** คืน SVG ที่สะอาด หรือ null ถ้าใช้ไม่ได้ (ตัดกลาง/แท็กไม่ปิด/ไม่มี viewBox) */
export function cleanSvg(input: unknown, max = SVG_MAX): string | null {
  if (typeof input !== 'string' || input.length > max) return null
  // โมเดลมักใส่คอมเมนต์ / XML prolog / title ซึ่งไม่มีผลกับภาพ ตัดออกก่อนตรวจ (ผลลัพธ์ยังประกอบใหม่จากแท็กที่อนุญาตเท่านั้น)
  const src = input.replace(/<!--[\s\S]*?-->|<\?xml[^>]*\?>|<(title|desc)\b[^<>]*>[^<>]*<\/\1>/g, '').trim()
  const re = /<(\/?)([A-Za-z]+)((?:\s+[A-Za-z_:][\w:.-]*\s*=\s*(?:"[^"<>]*"|'[^'<>]*'))*)\s*(\/?)>/g
  const stack: string[] = []
  const ids = new Set<string>()
  let out = '', last = 0, size = '', m: RegExpExecArray | null, nodes = 0
  while ((m = re.exec(src))) {
    const [all, close, tag, attrs, self] = m
    if (src.slice(last, m.index).trim()) return null // มีข้อความหรือเศษที่อ่านไม่ได้
    last = m.index + all.length
    if (!TAGS.has(tag) || (!stack.length && (size || tag !== 'svg'))) return null
    if (++nodes > 12000 || stack.length > 64) return null
    if (close) { if (stack.pop() !== tag) return null; out += `</${tag}>`; continue }
    let a = ''
    const seen = new Set<string>()
    for (const [, name, dq, sq] of attrs.matchAll(/([A-Za-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      const value = dq ?? sq ?? ''
      if (!ATTRS.has(name) || seen.has(name) || /[&\\]|javascript:|data:|expression\s*\(|url\(\s*(?!#[\w-]+\s*\))/i.test(value)) continue
      if (/^(?:x|y|x1|y1|x2|y2|cx|cy|r|rx|ry|width|height|stroke-width|opacity|fill-opacity|stroke-opacity|offset|stop-opacity)$/.test(name)) {
        const number = Number(value.replace(/%$/, ''))
        if (!Number.isFinite(number) || Math.abs(number) > 1000000) continue
        if (/opacity$/.test(name) && (number < 0 || number > 1)) continue
      }
      if (name === 'd' && value.length > 30000) continue
      if (name === 'points' && value.length > 12000) continue
      if (name === 'transform' && !/^(?:(?:translate|scale|rotate|skewX|skewY|matrix)\([\d.,+\-\s]+\)\s*)+$/.test(value)) continue
      if ((name === 'fill' || name === 'stroke' || name === 'stop-color') && !/^(?:none|currentColor|#[\da-f]{3,8}|[a-z]{3,20}|url\(#[\w.-]+\))$/i.test(value)) continue
      if (name === 'id') { if (!/^[A-Za-z_][\w.-]{0,63}$/.test(value) || ids.has(value)) return null; ids.add(value) }
      if (!stack.length && (name === 'width' || name === 'height')) continue
      seen.add(name)
      a += ` ${name}="${value}"`
    }
    if (!stack.length) {
      const box = a.match(/viewBox="\s*-?[\d.]+[\s,]+-?[\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*"/)
      if (!box || !(+box[1] > 0) || !(+box[2] > 0) || self) return null
      size = ` xmlns="http://www.w3.org/2000/svg" width="${+box[1]}" height="${+box[2]}"`
      a = size + a
    }
    out += `<${tag}${a}${self ? '/' : ''}>`
    if (!self) stack.push(tag)
  }
  return size && !stack.length && !src.slice(last).trim() ? out : null
}

export function cleanArtMap(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {}
  if (!raw || typeof raw !== 'object') return out
  for (const [id, svg] of Object.entries(raw as Record<string, unknown>)) {
    // ค่าที่บันทึกแล้วมี xmlns/width/height ซึ่งจะถูกสร้างใหม่
    const clean = /^[a-z0-9_]{1,20}$/i.test(id) ? cleanSvg(typeof svg === 'string' ? svg.replace(/ xmlns="[^"]*"/, '') : svg) : null
    if (clean && Object.keys(out).length < ART_MAX) out[id] = clean
  }
  return out
}

export function shotArt(raw: unknown, art: Record<string, string>): ShotArt | undefined {
  const a = raw as { id?: unknown; at?: unknown } | null | undefined
  if (!a || typeof a.id !== 'string' || !Object.prototype.hasOwnProperty.call(art, a.id)) return undefined
  return { id: a.id, at: ART_SPOTS.includes(a.at as any) ? (a.at as ShotArt['at']) : 'right' }
}
