import type { Production } from './director'

export interface AdvancedIssue {
  code: string
  severity: 'critical' | 'warning' | 'info'
  message: string
  recommendation: string
  shot?: number
  asset?: string
}

export interface CharacterDna {
  group: string
  assets: number
  palettes: string[][]
  assetPalettes: Record<string, string[]>
  assetViewBoxes: Record<string, string>
  shapeRanges: [number, number]
  viewBoxes: string[]
}

const shapeTags = ['path', 'circle', 'ellipse', 'rect', 'polygon', 'polyline', 'line']
const countShapes = (svg: string) => (svg.match(/<(?:path|circle|ellipse|rect|polygon|polyline|line)\b/g) ?? []).length
const colors = (svg: string) => [...new Set((svg.match(/#[\da-f]{3,8}\b/gi) ?? []).map(x => x.toLowerCase()))].sort()
const viewBox = (svg: string) => svg.match(/\bviewBox=["']([^"']+)["']/i)?.[1]?.trim().replace(/\s+/g, ' ') ?? 'missing'
const charGroup = (id: string) => id.match(/^a(\d)(?:\d+)?$/)?.[1] ?? null

/** Stable, source-only Character DNA summary. It is a heuristic identity guard, not face recognition. */
export function buildCharacterDna(art: Record<string, string> | undefined): CharacterDna[] {
  const groups = new Map<string, { id: string; svg: string }[]>()
  for (const [id, svg] of Object.entries(art ?? {})) {
    const group = charGroup(id)
    if (!group || typeof svg !== 'string') continue
    const rows = groups.get(group) ?? []
    rows.push({ id, svg })
    groups.set(group, rows)
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([group, rows]) => {
    const shapeCounts = rows.map(x => countShapes(x.svg))
    return {
      group,
      assets: rows.length,
      palettes: rows.map(x => colors(x.svg)),
      assetPalettes: Object.fromEntries(rows.map(x => [x.id, colors(x.svg)])),
      assetViewBoxes: Object.fromEntries(rows.map(x => [x.id, viewBox(x.svg)])),
      shapeRanges: [Math.min(...shapeCounts), Math.max(...shapeCounts)] as [number, number],
      viewBoxes: [...new Set(rows.map(x => viewBox(x.svg)))],
    }
  })
}

/** Compare only shared character groups; added poses are allowed, identity palette/viewBox drift is not. */
export function compareCharacterDna(before: Record<string, string> | undefined, after: Record<string, string> | undefined): string[] {
  const a = buildCharacterDna(before), b = buildCharacterDna(after)
  const right = new Map(b.map(x => [x.group, x]))
  const issues: string[] = []
  for (const old of a) {
    const next = right.get(old.group)
    if (!next) { issues.push(`character group ${old.group} disappeared`); continue }
    for (const [assetId, oldPalette] of Object.entries(old.assetPalettes)) {
      const newPalette = next.assetPalettes[assetId]
      if (!newPalette) continue // Removing a pose is evaluated by the outer asset-presence audit.
      const a = new Set(oldPalette), b = new Set(newPalette)
      if (a.size && b.size) {
        const overlap = [...a].filter(c => b.has(c)).length / Math.max(1, new Set([...a, ...b]).size)
        if (overlap < 0.65) issues.push(`character asset ${assetId} palette identity drift (${Math.round(overlap * 100)}% overlap)`)
      }
      if (old.assetViewBoxes[assetId] !== next.assetViewBoxes[assetId]) issues.push(`character asset ${assetId} viewBox identity changed`)
    }
  }
  return issues
}

/** Deterministic pacing/continuity checks; recommendations only, never silently rewrites the edit. */
export function auditAdvancedProduction(p: Production): AdvancedIssue[] {
  const issues: AdvancedIssue[] = []
  const add = (code: string, severity: AdvancedIssue['severity'], message: string, recommendation: string, shot?: number) =>
    issues.push({ code, severity, message, recommendation, ...(shot ? { shot } : {}) })
  const timeline = Array.isArray(p?.timeline) ? p.timeline : []
  const vectorShots = Array.isArray(p?.vector?.shots) ? p.vector.shots : []

  let staticRun = 0
  for (let i = 0; i < timeline.length; i++) {
    const shot = timeline[i]
    const duration = Number(shot.end) - Number(shot.start)
    const line = typeof shot.say === 'string' ? shot.say.trim() : ''
    const charsPerSecond = duration > 0 ? [...line].length / duration : Infinity
    const v = vectorShots[i]
    const cam = v?.cam ?? shot.cam ?? 'still'
    const pose = shot.pose ?? 'unspecified'
    const prev = i ? timeline[i - 1] : null
    const prevV = i ? vectorShots[i - 1] : null
    const prevCam = prevV?.cam ?? prev?.cam ?? 'still'
    const prevPose = prev?.pose ?? 'unspecified'
    const hasMotionCue = !!(shot.move || shot.fx?.length || !!shot.trans || cam !== 'still')

    if (duration > 0 && duration < 0.65) add('pacing.shot_too_short', 'warning', `ช็อต ${i + 1} สั้นเพียง ${duration.toFixed(2)} วินาที อาจอ่านภาพไม่ทัน`, 'เพิ่มเวลาหรือทำให้ช็อตเป็นจังหวะตัดเร็วโดยมีเหตุผลด้านการเล่าเรื่อง', i + 1)
    if (duration > 8) add('pacing.shot_too_long', 'warning', `ช็อต ${i + 1} ยาว ${duration.toFixed(1)} วินาที`, 'เพิ่มการเคลื่อนไหวหรือแบ่งช็อตเมื่อเนื้อหาต้องการจังหวะที่กระชับ', i + 1)
    if (line && duration > 0 && charsPerSecond > 15) add('audio.narration_density', 'warning', `ช็อต ${i + 1} มีบทพูดประมาณ ${charsPerSecond.toFixed(1)} ตัวอักษรต่อวินาที`, 'เพิ่มเวลา ลดข้อความโดยรักษาความหมาย หรือแบ่งบทเป็นหลายช็อต', i + 1)
    if (i && cam === prevCam && pose === prevPose && !hasMotionCue) staticRun++
    else staticRun = 0
    if (staticRun === 3) add('motion.static_run', 'warning', `พบอย่างน้อย 4 ช็อตติดกันที่ใช้กล้องและท่าทางเดิม`, 'ตรวจจังหวะภาพ เพิ่มการเคลื่อนไหวหรือเปลี่ยนขนาดภาพเมื่อเหมาะสม', i + 1)
    if (i && shot.scene && prev?.scene === shot.scene && shot.bg !== prev.bg && !shot.trans)
      add('continuity.background_jump', 'info', `ฉาก ${shot.scene} เปลี่ยนพื้นหลังโดยไม่มี transition ระบุ`, 'ตรวจว่าเป็นการเปลี่ยนสถานที่ในฉากเดียวกันโดยตั้งใจหรือไม่', i + 1)
    if (i && shot.speaker && shot.speaker !== prev?.speaker && shot.speaker !== 'narrator' && !p.characters?.some(c => c.model === shot.speaker))
      add('continuity.unknown_speaker', 'warning', `ช็อต ${i + 1} เปลี่ยนไปใช้ผู้พูดที่ไม่มีใน Character Bible`, 'เพิ่มตัวละครหรือแก้รหัสผู้พูดให้ตรงกับ Character Bible', i + 1)
  }

  const dna = buildCharacterDna(p?.vector?.art)
  for (const group of dna) {
    if (group.assets < 2) continue
    const palettes = group.palettes
    const all = new Set(palettes.flat())
    const common = palettes.length ? [...all].filter(c => palettes.every(row => row.includes(c))) : []
    if (all.size >= 8 && common.length / all.size < 0.15)
      add('character.dna_palette_spread', 'warning', `ตัวละครกลุ่ม a${group.group} มีสีในแต่ละ asset กระจายมาก`, 'ล็อกสีหลักของผม เสื้อผ้า ผิว และเครื่องประดับใน Character Bible', undefined)
    if (group.viewBoxes.length > 1)
      add('character.dna_viewbox_drift', 'warning', `ตัวละครกลุ่ม a${group.group} ใช้ viewBox หลายรูปแบบ`, 'ปรับสัดส่วนกรอบตัวละครให้คงที่ระหว่างท่าทาง', undefined)
  }

  // A source-only audio readiness check; real waveform/lip-sync validation requires rendered audio/video samples.
  const speakerIds = new Set((p.characters ?? []).map(c => c.model))
  const unknownSpeakers = timeline.filter(s => s.speaker && s.speaker !== 'narrator' && !speakerIds.has(s.speaker)).length
  if (unknownSpeakers) add('audio.speaker_mapping', 'warning', `มี ${unknownSpeakers} ช็อตที่ผู้พูดไม่ตรงกับ Character Bible`, 'ตรวจ mapping ผู้พูดก่อนสร้างเสียงและส่งออก')

  return issues.slice(0, 80)
}

export const ADVANCED_AUDIT_CAPABILITIES = [
  'character-dna-source-fingerprint', 'character-palette-and-viewbox-drift',
  'shot-pacing', 'narration-density', 'static-motion-runs', 'scene-background-continuity',
  'speaker-mapping', 'rendered-audio-waveform-and-lip-sync-require-browser-samples',
] as const
