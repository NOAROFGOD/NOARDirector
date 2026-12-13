// สไตล์ภาพของ NOAR: ฟิลเตอร์บนเฟรม ใช้ blend mode (ไม่ใช้ ctx.filter ซึ่ง Safari บน iOS ยังพึ่งไม่ได้)
// พรีวิวและการส่งออกเรียกฟังก์ชันเดียวกัน จึงได้ภาพตรงกัน
export const LOOKS = [
  { id: 'none', th: 'ต้นฉบับ', sw: '#8bbf6a' },
  { id: 'pixel', th: '8-bit', sw: '#5b4bd6' },
  { id: 'ink', th: 'หมึกจีน', sw: '#6b6b6b' },
  { id: 'oil', th: 'สีน้ำมัน', sw: '#1f5fbf' },
  { id: 'comic', th: 'การ์ตูนคอมิก', sw: '#e23b3b' },
  { id: 'film', th: 'ฟิล์มเก่า', sw: '#a9824f' },
  { id: 'neon', th: 'นีออน', sw: '#d63bd0' },
  { id: 'blueprint', th: 'พิมพ์เขียว', sw: '#1c4e8a' },
] as const
export type LookId = (typeof LOOKS)[number]['id']

const KEY = 'noar-look'
const isLook = (v: unknown): v is LookId => LOOKS.some((l) => l.id === v)

export function setLook(v: LookId, topic: string) { try { localStorage.setItem(`${KEY}:${topic}`, v) } catch { /* ignore */ } }

/** ลำดับ: ผู้ใช้แตะเลือกในเรื่องนี้ → สไตล์ที่เลือกตอนทำบท → AI เลือก → เดาจากแนวเรื่อง */
export function lookFor(m: { topic?: string; styleId?: string; look?: string; genre?: string }): LookId {
  try { const v = localStorage.getItem(`${KEY}:${m.topic ?? ''}`); if (isLook(v)) return v } catch { /* ไม่มี storage */ }
  const picked = m.styleId && m.styleId !== 'auto' ? m.styleId : ''
  if (!picked && isLook(m.look)) return m.look
  const styleId = picked || m.genre || ''
  if (/pixel|8-?bit|ascii|arcade/.test(styleId)) return 'pixel'
  if (/ink|sumi|calligraph|history|legend/.test(styleId)) return 'ink'
  if (/oil|impression|van-?gogh|paint/.test(styleId)) return 'oil'
  if (/comic|manga|halftone|pop-art/.test(styleId)) return 'comic'
  if (/film|vintage|archive|sepia|noir|horror|mystery/.test(styleId)) return 'film'
  if (/neon|synth|vapor|cyber|sci-?fi|tech/.test(styleId)) return 'neon'
  if (/blueprint/.test(styleId)) return 'blueprint'
  return 'none'
}

let tmp: HTMLCanvasElement | null = null

export function applyLook(g: CanvasRenderingContext2D, look: LookId) {
  if (look === 'none') return
  const c = g.canvas, W = c.width, H = c.height
  const fill = (color: string, op: GlobalCompositeOperation, alpha = 1) => {
    g.globalCompositeOperation = op; g.globalAlpha = alpha; g.fillStyle = color; g.fillRect(0, 0, W, H)
  }
  g.save()
  if (look === 'pixel') {
    tmp ??= document.createElement('canvas')
    tmp.width = Math.round(W / 5); tmp.height = Math.round(H / 5)
    tmp.getContext('2d')!.drawImage(c, 0, 0, tmp.width, tmp.height)
    g.imageSmoothingEnabled = false
    g.drawImage(tmp, 0, 0, W, H)
  } else if (look === 'ink') {
    fill('#808080', 'saturation')
    g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.45; g.drawImage(c, 0, 0)
    fill('#f1e8d4', 'multiply')
  } else if (look === 'oil') {
    g.globalAlpha = 0.3; g.drawImage(c, 6, 3); g.drawImage(c, -5, -4)
    g.globalCompositeOperation = 'overlay'; g.lineWidth = 5; g.lineCap = 'round'; g.globalAlpha = 0.28
    for (let i = 0; i < 700; i++) { // ตำแหน่งคงที่จาก i: เฟรมเดิมได้ภาพเดิม
      const x = (i * 197) % W, y = (i * 331) % H, a = Math.sin(x / 90) + Math.cos(y / 120)
      g.strokeStyle = i % 3 ? '#ffd54a' : '#1d4fd8'
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 26 * Math.cos(a), y + 26 * Math.sin(a)); g.stroke()
    }
  } else if (look === 'comic') {
    g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.7; g.drawImage(c, 0, 0)
    g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.16; g.fillStyle = '#000'
    for (let y = 6; y < H; y += 12) for (let x = (y % 24) / 2; x < W; x += 12) { g.beginPath(); g.arc(x, y, 2.5, 0, 7); g.fill() }
  } else if (look === 'film') {
    fill('#704a1f', 'color', 0.75)
    const v = g.createRadialGradient(W / 2, H / 2, W * 0.35, W / 2, H / 2, H * 0.65)
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(20,8,0,0.7)')
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = v; g.fillRect(0, 0, W, H)
  } else if (look === 'neon') {
    const n = g.createLinearGradient(0, 0, W, H)
    n.addColorStop(0, '#ff2bd6'); n.addColorStop(1, '#17d9ff')
    g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.75; g.fillStyle = n; g.fillRect(0, 0, W, H)
    g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.35; g.drawImage(c, 0, 0)
  } else {
    fill('#1c4e8a', 'color')
    g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.15; g.strokeStyle = '#fff'; g.lineWidth = 1
    for (let x = 0; x < W; x += 40) g.strokeRect(x, 0, 40, H)
    for (let y = 0; y < H; y += 40) g.strokeRect(0, y, W, 40)
  }
  g.restore()
}
