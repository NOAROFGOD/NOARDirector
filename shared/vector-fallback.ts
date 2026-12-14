// พื้นหลังสำรองแบบโค้ดวาดเอง (0 Neurons) ใช้เมื่อ DeepSeek วาดพื้นหลังของสถานที่หนึ่งไม่ครบหรือไม่ผ่านการตรวจ
// เดิมช็อตของสถานที่นั้นถูกยัดไปใช้พื้นหลังของสถานที่อื่น (เช่น เวทีหาเสียงไปอยู่ในคูหาเลือกตั้ง) ตอนนี้ได้ฉากสีต่างกันตามชื่อสถานที่
const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h }
function hsl(h: number, s: number, l: number) {
  h = ((h % 360) + 360) % 360; s /= 100; l /= 100
  const k = (n: number) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l)
  const f = (n: number) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))))).toString(16).padStart(2, '0')
  return `#${f(0)}${f(8)}${f(4)}`
}

export function proceduralBg(name: string, index: number): string {
  const hv = hash(name), h = (index * 67 + (hv % 40) + 200) % 360
  const lx = 18 + (hv % 7) * 12 // ตำแหน่งแสง
  const wall = hsl(h, 40, 30), far = hsl(h + 12, 32, 17), glow = hsl(h + 38, 85, 72), floor = hsl(h, 28, 13), dark = hsl(h, 35, 8)
  const bld = Array.from({ length: 7 }, (_, i) => {
    const w = 12 + ((hv >> (i * 2)) % 9), x = i * 16 - 4, top = 52 + ((hv >> i) % 30)
    return `<rect x="${x}" y="${top}" width="${w}" height="${100 - top}" fill="${far}" opacity="${0.7 + (i % 3) * 0.1}"/>`
  }).join('')
  const win = Array.from({ length: 4 }, (_, i) => `<rect x="${10 + i * 25}" y="${104 + (i % 2) * 6}" width="14" height="${18 - (i % 2) * 4}" rx="2" fill="${glow}" opacity="${0.42 + (i % 2) * 0.15}"/>`).join('')
  const lines = Array.from({ length: 7 }, (_, i) => `<line x1="54" y1="138" x2="${-30 + i * 28}" y2="192" stroke="${hsl(h, 25, 20)}" stroke-width="0.6" opacity="0.7"/>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="108" height="192" viewBox="0 0 108 192"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hsl(h, 45, 20)}"/><stop offset="1" stop-color="${hsl(h + 8, 50, 38)}"/></linearGradient><radialGradient id="g" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${glow}" stop-opacity="0.55"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient></defs><rect width="108" height="192" fill="url(#s)"/><circle cx="${lx}" cy="46" r="44" fill="url(#g)"/>${bld}<rect x="0" y="100" width="108" height="40" fill="${wall}"/><rect x="0" y="100" width="108" height="3" fill="${hsl(h + 20, 50, 48)}" opacity="0.6"/>${win}<polygon points="0,138 108,138 108,192 0,192" fill="${floor}"/>${lines}<polygon points="0,56 9,78 8,192 0,192" fill="${dark}" opacity="0.8"/><rect x="0" y="150" width="108" height="42" fill="#080a14" opacity="0.35"/></svg>`
}
