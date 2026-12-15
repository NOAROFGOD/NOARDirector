/** Pixel QA over rendered frames. Heuristics flag review candidates; they do not judge artistic meaning. */
export interface PixelShotReport {
  shot: number
  meanLuma: number
  contrast: number
  saturation: number
  colorBuckets: number
  occupiedRatio: number
  edgeEnergy: number
  topSafeZoneOccupancy: number
  bottomSafeZoneOccupancy: number
  flags: string[]
}
export interface PixelAudit {
  score: number
  shots: PixelShotReport[]
  issues: string[]
  contactSheet: string
  summary: { critical: number; warning: number; info: number; frames: number }
}

function inspect(ctx: CanvasRenderingContext2D, shot: number): PixelShotReport {
  const { width, height } = ctx.canvas
  const data = ctx.getImageData(0, 0, width, height).data
  let sum = 0, sum2 = 0, occupied = 0, satSum = 0, edge = 0, edgeN = 0
  let topOccupied = 0, topN = 0, bottomOccupied = 0, bottomN = 0
  const buckets = new Set<string>()
  const lumas = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3]
      const lum = .2126 * r + .7152 * g + .0722 * b
      lumas[y * width + x] = lum
      const sat = Math.max(r, g, b) - Math.min(r, g, b)
      sum += lum; sum2 += lum * lum; satSum += sat
      const active = a > 12 && lum > 24 && lum < 245
      if (active) occupied++
      if (y < height * .25) { topN++; if (active) topOccupied++ }
      if (y > height * .72) { bottomN++; if (active) bottomOccupied++ }
      if ((x % 2 === 0) && (y % 2 === 0)) buckets.add(`${r >> 5}${g >> 5}${b >> 5}`)
      if (x > 0 && x % 2 === 0) { edge += Math.abs(lum - lumas[y * width + x - 1]); edgeN++ }
      if (y > 0 && y % 2 === 0) { edge += Math.abs(lum - lumas[(y - 1) * width + x]); edgeN++ }
    }
  }
  const n = width * height, mean = sum / n
  const contrast = Math.sqrt(Math.max(0, sum2 / n - mean * mean))
  const occupiedRatio = occupied / n
  const saturation = satSum / n
  const edgeEnergy = edge / Math.max(1, edgeN)
  const topSafeZoneOccupancy = topOccupied / Math.max(1, topN)
  const bottomSafeZoneOccupancy = bottomOccupied / Math.max(1, bottomN)
  const flags: string[] = []
  if (contrast < 18) flags.push('คอนทราสต์ต่ำมาก ภาพอาจแบน')
  else if (contrast < 28) flags.push('คอนทราสต์ค่อนข้างต่ำ')
  if (buckets.size < 7) flags.push('สีในภาพมีความหลากหลายน้อย')
  if (occupiedRatio < .10) flags.push('รายละเอียดที่มองเห็นมีสัดส่วนน้อย')
  if (mean < 26) flags.push('ภาพมืดมาก')
  if (mean > 235) flags.push('ภาพสว่างมาก')
  if (edgeEnergy < 3.2) flags.push('รายละเอียดขอบภาพต่ำ อาจดูนุ่มหรือเบลอ')
  if (topSafeZoneOccupancy > .88) flags.push('พื้นที่ด้านบนแน่น อาจชนกับข้อความหรือ HUD')
  if (bottomSafeZoneOccupancy > .90) flags.push('พื้นที่ด้านล่างแน่น อาจชนกับคำบรรยาย')
  if (saturation < 9 && contrast < 32) flags.push('สีค่อนข้างจืดและแบน')
  return {
    shot, meanLuma: Math.round(mean), contrast: Math.round(contrast), saturation: Math.round(saturation),
    colorBuckets: buckets.size, occupiedRatio: Number(occupiedRatio.toFixed(3)), edgeEnergy: Number(edgeEnergy.toFixed(2)),
    topSafeZoneOccupancy: Number(topSafeZoneOccupancy.toFixed(3)), bottomSafeZoneOccupancy: Number(bottomSafeZoneOccupancy.toFixed(3)), flags,
  }
}

export function auditContactSheet(frames: HTMLCanvasElement[], shotNumbers: number[] = []): PixelAudit {
  if (!frames.length) throw new Error('ไม่มีเฟรมสำหรับตรวจภาพ')
  const selected = frames.slice(0, 36)
  const cellW = 180, cellH = 320, cols = Math.min(4, selected.length), rows = Math.ceil(selected.length / cols)
  const sheet = document.createElement('canvas'); sheet.width = cols * cellW; sheet.height = rows * cellH
  const out = sheet.getContext('2d', { willReadFrequently: true })
  if (!out) throw new Error('สร้าง Contact Sheet ไม่สำเร็จ')
  out.fillStyle = '#101522'; out.fillRect(0, 0, sheet.width, sheet.height)
  const shots = selected.map((frame, i) => {
    const cell = document.createElement('canvas'); cell.width = 90; cell.height = 160
    const c = cell.getContext('2d', { willReadFrequently: true })
    if (!c) throw new Error('สร้างพื้นที่วิเคราะห์ภาพไม่สำเร็จ')
    c.drawImage(frame, 0, 0, 90, 160)
    const shotNumber = shotNumbers[i] ?? i + 1
    const report = inspect(c, shotNumber)
    const x = (i % cols) * cellW, y = Math.floor(i / cols) * cellH
    out.drawImage(frame, x, y, cellW, cellH)
    out.fillStyle = 'rgba(8,12,22,.78)'; out.fillRect(x, y + cellH - 25, cellW, 25)
    out.fillStyle = '#fff'; out.font = 'bold 13px sans-serif'; out.fillText(`SHOT ${shotNumber} · ${report.flags.length ? 'REVIEW' : 'OK'}`, x + 8, y + cellH - 8)
    return report
  })
  const issues = shots.flatMap(s => s.flags.map(f => `Shot ${s.shot}: ${f}`))
  const critical = shots.filter(s => s.flags.some(f => /มืดมาก|สว่างมาก|คอนทราสต์ต่ำมาก/.test(f))).length
  const warning = shots.filter(s => s.flags.length > 0).length
  const score = Math.max(0, Math.round(100 - shots.reduce((n, s) => n + s.flags.reduce((m, f) => m + (/มาก|แน่น/.test(f) ? 10 : 5), 0), 0) / Math.max(1, shots.length)))
  return {
    score, shots, issues,
    summary: { critical, warning, info: Math.max(0, shots.length - warning), frames: shots.length },
    contactSheet: sheet.toDataURL('image/jpeg', .78),
  }
}
