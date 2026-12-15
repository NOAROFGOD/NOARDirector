import type { Production } from './director'
import { cleanSvg } from './svg-art'
import { auditAdvancedProduction } from './advanced-audit'

export type AuditSeverity = 'critical' | 'warning' | 'info'
export interface ProductionAuditIssue {
  code: string
  severity: AuditSeverity
  message: string
  shot?: number
  asset?: string
  recommendation: string
}
export interface ProductionAudit {
  score: number
  status: 'PASS' | 'REVIEW' | 'BLOCKED'
  counts: { critical: number; warning: number; info: number }
  metrics: {
    shots: number; assets: number; characters: number; duration: number
    averageShotSeconds: number; uniqueBackgrounds: number; narrationCharacters: number
    vectorCoverage: number; repeatedNarration: number; repeatedCameraRuns: number
  }
  issues: ProductionAuditIssue[]
  createdAt: string
}

const norm = (s: string) => s.toLocaleLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '')
const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)
const shapeCount = (s: string) => (s.match(/<(?:path|circle|ellipse|rect|polygon|polyline|line)\b/g) ?? []).length
const paletteCount = (s: string) => new Set(s.match(/#[\da-f]{3,8}\b/gi) ?? []).size
const PLAN_CAMS = new Set(['still', 'push', 'pull', 'left', 'right', 'up', 'down', 'shake', 'drift'])
const VECTOR_CAMS = new Set(['still', 'in', 'out', 'left', 'right', 'up', 'down', 'shake', 'tilt', 'close'])
const VECTOR_SIZES = new Set(['wide', 'mid', 'close'])
const VECTOR_TRANSITIONS = new Set(['cut', 'fade', 'wipe', 'dip'])

/** Lightweight freshness token: rejects reviews against stale server snapshots without sending the project itself. */
export function visualReviewSignature(p: Production): string {
  const shots = (p?.plan?.shots ?? []).map(s => ({
    say: s.say, scene: s.scene, bg: s.bg, items: s.items, view: s.view, cam: s.cam, mood: s.mood, speaker: s.speaker,
    key: s.key ?? null, move: s.move ?? null, card: s.card ?? null, art: s.art ?? null,
    intent: s.intent ?? null, action: s.action ?? null, lighting: s.lighting ?? null,
    atmosphere: s.atmosphere ?? null, light: s.light ?? null, pose: s.pose ?? null, hold: s.hold ?? null,
  }))
  const vector = p?.vector
  const entries = Object.entries(vector?.art ?? {}).sort(([a], [b]) => a.localeCompare(b))
  // Two independent 32-bit rolling hashes keep the token compact while detecting same-length source edits.
  const hash = (value: string, seed: number) => {
    let h = seed >>> 0
    for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619) >>> 0
    return h.toString(16).padStart(8, '0')
  }
  const artFingerprints = entries.map(([id, svg]) => [id, typeof svg === 'string' ? `${svg.length}:${hash(svg, 2166136261)}${hash(svg, 2246822519)}` : 'invalid'])
  const snapshot = JSON.stringify({
    title: p?.plan?.title, duration: p?.meta?.duration,
    characters: p?.characters ?? [], planCharacters: p?.plan?.characters ?? [],
    shots, vectorShots: vector?.shots ?? [], artFingerprints,
  })
  return `${snapshot.length}:${hash(snapshot, 2166136261)}${hash(snapshot, 2246822519)}`
}

/** Full, deterministic production audit. It never changes the user's script or project. */
export function auditProduction(p: Production): ProductionAudit {
  const issues: ProductionAuditIssue[] = []
  const add = (code: string, severity: AuditSeverity, message: string, recommendation: string, extra: Partial<ProductionAuditIssue> = {}) =>
    issues.push({ code, severity, message, recommendation, ...extra })
  const timeline = Array.isArray(p?.timeline) ? p.timeline : []
  const shots = Array.isArray(p?.plan?.shots) ? p.plan.shots : []
  const art = p?.vector?.art && typeof p.vector.art === 'object' ? p.vector.art : {}
  const vectorShots = Array.isArray(p?.vector?.shots) ? p.vector.shots : []
  const duration = finite(p?.meta?.duration) ? p.meta.duration : 0

  if (!timeline.length) add('timeline.empty', 'critical', 'ไม่พบ Timeline สำหรับเรนเดอร์', 'สร้าง Timeline ใหม่จากบทก่อนส่งออก')
  if (shots.length && timeline.length !== shots.length) add('timeline.count_mismatch', 'critical', `จำนวนช็อตในบท (${shots.length}) ไม่ตรงกับ Timeline (${timeline.length})`, 'สร้าง Timeline ใหม่โดยรักษาบทและลำดับช็อตเดิม')
  if (p?.vector && vectorShots.length !== timeline.length) add('vector.count_mismatch', 'critical', `จำนวนภาพเวกเตอร์ (${vectorShots.length}) ไม่ตรงกับ Timeline (${timeline.length})`, 'ซ่อม shot map ให้มีหนึ่งภาพต่อหนึ่งช็อต')
  if (duration <= 0 || !finite(duration)) add('duration.invalid', 'critical', 'ความยาวโปรเจกต์ไม่ถูกต้อง', 'คำนวณความยาวจาก Timeline ใหม่')

  let previousStart = -Infinity, previousEnd = 0, totalNarration = 0, repeatedNarration = 0, repeatedCameraRuns = 0
  const seenNarration = new Map<string, number>()
  const bgSet = new Set<string>()
  for (let i = 0; i < timeline.length; i++) {
    const s = timeline[i]
    const n = i + 1
    if (!finite(s.start) || !finite(s.end) || s.start < 0 || s.end <= s.start) {
      add('timeline.invalid_range', 'critical', `ช็อต ${n} มีช่วงเวลาไม่ถูกต้อง`, 'แก้เวลาเริ่มและเวลาจบให้เป็นตัวเลขและจบหลังเริ่ม', { shot: n })
      continue
    }
    if (s.start < previousStart) add('timeline.unsorted', 'critical', `ช็อต ${n} เริ่มก่อนช็อตก่อนหน้า`, 'เรียง Timeline ตามเวลาเริ่ม', { shot: n })
    if (i && s.start < previousEnd - 0.03) add('timeline.overlap', 'warning', `ช็อต ${n} ซ้อนทับกับช็อตก่อนหน้า`, 'ตรวจจังหวะตัดต่อและเสียงประกอบ', { shot: n })
    if (i && s.start > previousEnd + 0.25) add('timeline.gap', 'warning', `มีช่องว่าง ${Math.round((s.start - previousEnd) * 100) / 100} วินาทีก่อนช็อต ${n}`, 'ตรวจว่าช่องว่างเป็นความตั้งใจหรือเกิดจากการจัดเวลา', { shot: n })
    previousStart = s.start; previousEnd = Math.max(previousEnd, s.end)
    const say = typeof s.say === 'string' ? s.say.trim() : ''
    totalNarration += say.length
    if (!say) add('script.empty_shot', 'warning', `ช็อต ${n} ไม่มีบทพูด`, 'ใส่บทพูดหรือระบุชัดว่าเป็นช็อตเงียบ', { shot: n })
    if (say.length > 110) add('script.long_line', 'warning', `ช็อต ${n} มีข้อความยาว ${say.length} ตัวอักษร`, 'แบ่งความคิดหรือปรับเวลาการอ่าน โดยห้ามตัดเนื้อหาสำคัญ', { shot: n })
    const key = norm(say)
    if (key.length >= 12) {
      const prior = seenNarration.get(key)
      if (prior !== undefined) { repeatedNarration++; add('script.duplicate', 'warning', `บทช็อต ${n} ซ้ำกับช็อต ${prior}`, 'เปลี่ยนเป็นเหตุการณ์หรือข้อมูลใหม่ ไม่ใช่การพูดซ้ำ', { shot: n }) }
      else seenNarration.set(key, n)
    }
    if (s.bg) bgSet.add(s.bg)
    if (s.cam && !PLAN_CAMS.has(s.cam)) add('timeline.invalid_camera', 'warning', `ช็อต ${n} ใช้มุมกล้อง ${s.cam} ที่ Vector Engine ไม่รู้จัก`, 'เปลี่ยนเป็น still / in / out / left / right / up / down / shake / tilt / close', { shot: n })
    if (i > 1 && s.cam && s.cam === timeline[i - 1].cam && s.cam === timeline[i - 2].cam) repeatedCameraRuns++
    if (s.art && !(p.vector?.art?.[s.art.id] || p.plan?.art?.[s.art.id])) add('asset.plan_art_missing', 'critical', `ช็อต ${n} อ้างอิงภาพ ${s.art.id} ที่ไม่มีอยู่`, 'คืน asset ที่หายไปหรือเปลี่ยนเป็น asset ที่มีอยู่', { shot: n, asset: s.art.id })
  }
  if (timeline.length && finite(timeline[timeline.length - 1]?.end) && duration > 0 && Math.abs(timeline[timeline.length - 1].end - duration) > 1.25)
    add('duration.timeline_mismatch', 'warning', 'ความยาว Timeline ไม่ตรงกับความยาวโปรเจกต์', 'ปรับ meta.duration ให้สอดคล้องกับช็อตสุดท้าย')
  if (repeatedCameraRuns) add('camera.repetition', 'info', `พบการใช้มุมกล้องเดิมติดกัน ${repeatedCameraRuns} ช่วง`, 'เพิ่มความหลากหลายของ wide / mid / close เมื่อเหมาะกับเนื้อหา')
  if (timeline.length > 0 && bgSet.size === 1) add('scene.low_variety', 'info', 'ทั้งเรื่องใช้พื้นหลังเพียงฉากเดียว', 'ตรวจว่าการใช้ฉากเดียวตรงกับเรื่องหรือควรเพิ่มสถานที่')

  const charIds = new Set((p?.characters ?? []).map(c => c.model))
  for (let i = 0; i < timeline.length; i++) {
    const speaker = timeline[i]?.speaker
    if (speaker && speaker !== 'narrator' && charIds.size && !charIds.has(speaker))
      add('character.unknown_speaker', 'warning', `ช็อต ${i + 1} อ้างผู้พูด ${speaker} ที่ไม่มีใน Character Bible`, 'ผูก speaker กับรหัสตัวละครที่มีอยู่', { shot: i + 1 })
  }

  const fingerprints = new Map<string, string>()
  for (const [id, svg] of Object.entries(art)) {
    if (!/^(?:bg|a|p|fx|hud)\d+$/.test(id)) add('asset.invalid_id', 'critical', `รหัส asset ${id} ไม่ตรงมาตรฐาน`, 'ใช้รูปแบบ bg1, a1, p1, fx1 หรือ hud1', { asset: id })
    if (typeof svg !== 'string' || !cleanSvg(svg, 100_000)) {
      add('asset.invalid_svg', 'critical', `SVG ${id} ไม่ผ่าน sanitizer`, 'สร้าง SVG ใหม่โดยใช้เฉพาะ tag และ attribute ที่ Renderer รองรับ', { asset: id })
      continue
    }
    const box = svg.match(/viewBox="([^"]+)"/)?.[1].trim().split(/[\s,]+/).map(Number)
    if (box && box.length === 4 && box[2] > 0 && box[3] > 0) {
      const expected = /^(?:bg|fx|hud)/.test(id) ? 108 / 192 : 60 / 100
      if (Math.abs(box[2] / box[3] - expected) >= 0.01) add('asset.viewbox_ratio', 'critical', `${id} มี viewBox ratio ไม่ตรงกับ Renderer`, 'ใช้สัดส่วน 108:192 สำหรับฉาก/เอฟเฟกต์ และ 60:100 สำหรับตัวละคร/วัตถุ', { asset: id })
    }
    const definedIds = new Set([...svg.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]))
    const gradientRefs = [...svg.matchAll(/url\(#([\w.-]+)\)/g)].map(m => m[1])
    for (const ref of gradientRefs) if (!definedIds.has(ref)) add('asset.missing_gradient', 'warning', `${id} อ้างอิง gradient #${ref} ที่ไม่มีอยู่`, 'เพิ่ม linearGradient/radialGradient ที่มี id ตรงกัน หรือใช้สีทึบ', { asset: id })
    const count = shapeCount(svg)
    if (/^bg\d+$/.test(id) && count < 18) add('asset.simple_background', 'warning', `${id} มีองค์ประกอบเพียง ${count} รูปทรง`, 'เพิ่มระยะลึก วัตถุสำคัญ และแสงเงาโดยไม่ใส่รายละเอียดรบกวน', { asset: id })
    if (/^a\d+$/.test(id) && count < 14) add('asset.simple_character', 'warning', `${id} มีองค์ประกอบเพียง ${count} รูปทรง`, 'ตรวจ silhouette ใบหน้า เสื้อผ้า มือ และเท้า', { asset: id })
    if (/^bg\d+$/.test(id) && paletteCount(svg) < 4) add('asset.narrow_palette', 'info', `${id} มีสีหลักน้อย`, 'ตรวจความต่างระหว่างฉากหน้า ฉากกลาง และฉากหลัง', { asset: id })
    const normalized = svg.replace(/\s+/g, '')
    const old = fingerprints.get(normalized)
    if (old && ((id.startsWith('bg') && old.startsWith('bg')) || (id.startsWith('a') && old.startsWith('a'))))
      add('asset.duplicate', 'warning', `${id} มี SVG เหมือน ${old} ทุกประการ`, 'ตรวจความหลากหลายของสถานที่หรือท่าทางตัวละคร', { asset: id })
    else fingerprints.set(normalized, id)
  }
  const characterGroups = new Map<string, { id: string; shapes: number; palette: number }[]>()
  for (const [id, svg] of Object.entries(art)) {
    const match = id.match(/^a(\d)(?:\d+)?$/)
    if (!match) continue
    const group = match[1]
    const list = characterGroups.get(group) ?? []
    list.push({ id, shapes: shapeCount(svg), palette: paletteCount(svg) })
    characterGroups.set(group, list)
  }
  for (const [group, poses] of characterGroups) {
    if (poses.length < 2) continue
    const minShapes = Math.min(...poses.map(x => x.shapes)), maxShapes = Math.max(...poses.map(x => x.shapes))
    const minPalette = Math.min(...poses.map(x => x.palette)), maxPalette = Math.max(...poses.map(x => x.palette))
    if (maxShapes > Math.max(1, minShapes) * 2.5) add('character.pose_complexity_drift', 'info', `ตัวละคร a${group} มีความซับซ้อนของรูปทรงต่างกันมากระหว่างท่า`, 'ตรวจให้สัดส่วนและรายละเอียดตัวละครคงที่ในทุกท่า')
    if (maxPalette - minPalette > 5) add('character.palette_drift', 'warning', `ตัวละคร a${group} มีจำนวนสีต่างกันมากระหว่างท่า`, 'ล็อกสีผม เสื้อผ้า ผิว และอุปกรณ์ให้สอดคล้องกัน')
  }

  for (let i = 0; i < vectorShots.length; i++) {
    const s = vectorShots[i]
    const refs = [s.bg, ...(s.actors ?? []), ...(s.fx ? [s.fx] : []), ...(s.hud ? [s.hud] : [])]
    if (s.cam && !VECTOR_CAMS.has(s.cam)) add('vector.invalid_camera', 'warning', `Vector shot ${i + 1} มี camera ${s.cam} ที่ไม่รองรับ`, 'เลือก camera ที่อยู่ในรายการของ Vector Engine', { shot: i + 1 })
    if (s.size && !VECTOR_SIZES.has(s.size)) add('vector.invalid_size', 'warning', `Vector shot ${i + 1} มี size ${s.size} ที่ไม่รองรับ`, 'ใช้ wide / mid / close', { shot: i + 1 })
    if (s.trans && !VECTOR_TRANSITIONS.has(s.trans)) add('vector.invalid_transition', 'warning', `Vector shot ${i + 1} มี transition ${s.trans} ที่ไม่รองรับ`, 'ใช้ cut / fade / wipe / dip', { shot: i + 1 })
    for (const ref of refs) if (ref && !art[ref]) add('vector.dangling_reference', 'critical', `ภาพช็อต ${i + 1} อ้างอิง ${ref} ที่ไม่มีอยู่`, 'สร้าง asset ที่ขาดหรือแก้ reference ให้ตรงกับ asset ที่มี', { shot: i + 1, asset: ref })
  }
  const assetCount = Object.keys(art).length
  const vectorCoverage = timeline.length ? Math.round((vectorShots.filter(s => !!s && !!art[s.bg]).length / timeline.length) * 100) : 0
  if (p.vector && vectorCoverage < 100) add('vector.coverage', 'warning', `ภาพพื้นหลังครอบคลุม ${vectorCoverage}% ของช็อต`, 'เติมภาพพื้นหลังที่ขาดให้ครบก่อนส่งออก', {})

  // Additional deterministic production checks (pacing, motion, continuity, Character DNA).
  issues.push(...auditAdvancedProduction(p))

  const counts = {
    critical: issues.filter(x => x.severity === 'critical').length,
    warning: issues.filter(x => x.severity === 'warning').length,
    info: issues.filter(x => x.severity === 'info').length,
  }
  const score = Math.max(0, Math.min(100, 100 - counts.critical * 18 - counts.warning * 6 - counts.info * 2))
  const status = counts.critical ? 'BLOCKED' : counts.warning ? 'REVIEW' : 'PASS'
  return {
    score, status, counts,
    metrics: {
      shots: timeline.length, assets: assetCount, characters: p?.characters?.length ?? 0, duration,
      averageShotSeconds: timeline.length ? Math.round((duration / timeline.length) * 100) / 100 : 0,
      uniqueBackgrounds: bgSet.size, narrationCharacters: totalNarration,
      vectorCoverage, repeatedNarration, repeatedCameraRuns,
    },
    issues: issues.slice(0, 100), createdAt: new Date().toISOString(),
  }
}
