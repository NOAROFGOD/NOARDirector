// ต่อ NOAR Brain เข้ากับ /api/generate: ค้นความรู้ด้วยโค้ด (0 Neurons) และเก็บรายงาน
import { createBrain, formatBrainContext } from '../shared/brain-v3/retrieve.js'
import { slimReport } from '../shared/brain-v3/admin.js'
import { checkScript, type Issue } from '../shared/brain-v3/quality'
import type { DirectorRequest } from '../shared/director'
import type { Env } from './lib'

type DB = NonNullable<Env['DB']>
export const CRITERIA = ['intent_fit', 'hook_strength', 'story_structure', 'causality', 'originality', 'character_truth', 'dialogue_quality', 'thai_plausibility', 'humor_or_emotion', 'pacing', 'payoff_ending', 'visual_readability', 'scene_variety', 'prop_use', 'camera_language', 'hud_fx_relevance', 'continuity', 'factual_discipline']

let brain: ReturnType<typeof createBrain> | null = null
export function getBrain(env: any, request: Request) {
  return (brain ??= createBrain(async (name) => {
    const r = await env.ASSETS.fetch(new URL('/brain/' + name, request.url).toString())
    if (!r.ok) {
      brain = null // ให้คำขอถัดไปลองโหลดใหม่
      throw new Error(`brain ${name}: HTTP ${r.status}`)
    }
    return r.json()
  }))
}

export interface BrainReport {
  startedAt: string
  brainUsage: any[]
  stages: any[]
  decisions: string[]
  applied: unknown[]
  error?: string
  final?: { label: string; total?: number }
}
export const newReport = (): BrainReport => ({ startedAt: new Date().toISOString(), brainUsage: [], stages: [], decisions: [], applied: [] })

/** ความรู้ของขั้นหนึ่ง คืนข้อความและจดว่า id ไหนเข้า prompt จริง โยน error ถ้าโหลดไม่ได้ */
export async function knowledge(env: Env, request: Request, req: DirectorRequest, stage: string, model: string, maxChars: number, report: BrainReport) {
  const prompt = [req.topic, req.brief, req.script?.slice(0, 1500)].filter(Boolean).join(' ')
  const found = await getBrain(env, request).retrieve({ prompt, genre: req.genre }, { stage })
  const { text, ids } = formatBrainContext(found, { maxChars })
  if (!ids.length) throw new Error('Brain retrieval ว่าง')
  report.brainUsage.push({ stage, model, ms: found.summary.ms, matchedPrompt: found.summary.matchedPrompt, items: ids.map((id) => ({ id, type: id.replace(/[-_\d]+$/, ''), title: '' })) })
  return text
}

/**
 * ค้นคลังสมองหลักทุกหมวดแบบหลายมุม "ด้วยโค้ด" (0 Neurons / 0 วินาทีรอโมเดล)
 * แทนที่ autonomousBrainExplore ที่ต้องจ้าง GLM ไปถามคำถามก่อน: ได้ความรู้กว้างกว่าและไม่เสียเงินสักตัว
 */
const SWEEP_FACETS = [
  'โครงเรื่อง ฮุก เหตุและผล จุดพลิก ตอนจบ callback',
  'บทสนทนา ตัวละครสองคน โต้ตอบ ความขัดแย้ง ประชด ความรู้สึก',
  'พร็อพ มือถือ หน้าจอ ข้อความ การ์ดข้อมูล หลักฐาน',
  'ย้อนอดีต ความทรงจำ แสง สี อารมณ์ ฉาก สถานที่ไทย',
  'มุมกล้อง ภาพใกล้ ช็อตแทรก จังหวะ ตัดต่อ ทรานซิชัน',
  'ตัวเลข ข้อเท็จจริง ความน่าเชื่อถือ มุก ตลก ความเศร้า',
]
export async function brainSweep(o: { env: Env; request: Request; req: DirectorRequest; report: BrainReport; maxChars?: number; exclude?: string[] }) {
  const { env, request, req, report } = o
  const topic = [req.topic, req.genre, req.brief].filter(Boolean).join(' | ')
  const brain = getBrain(env, request)
  const merged: any = { used: { craft: [], expansion: [], principles: [], v2: [], scenarios: [], banks: [], doctrine: [] }, summary: { total: 0, ms: 0, matchedPrompt: true } }
  const seen = new Set<string>(o.exclude ?? [])
  try {
    for (const facet of SWEEP_FACETS) {
      const found = await brain.retrieve({ prompt: `${topic} ${facet}`, genre: req.genre }, { stage: 'explore' })
      merged.summary.ms += found.summary.ms
      for (const [kind, items] of Object.entries(found.used)) {
        for (const it of items as any[]) {
          if (!it?.id || seen.has(it.id)) continue
          seen.add(it.id)
          merged.used[kind].push(it)
        }
      }
    }
  } catch (e) {
    report.decisions.push(`brain_sweep_failed:${(e as Error).message}`)
    return ''
  }
  const { text, ids } = formatBrainContext(merged, { maxChars: o.maxChars ?? 7000 })
  report.brainUsage.push({ stage: 'brain_sweep', model: 'local-retrieval (0 Neurons)', facets: SWEEP_FACETS.length, ms: merged.summary.ms, matchedPrompt: true, items: ids })
  report.decisions.push(`brain_sweep_facets:${SWEEP_FACETS.length};unique_knowledge:${ids.length};neurons:0`)
  return ids.length ? text : ''
}

const shotsOf = (s: any): any[] => (Array.isArray(s?.shots) ? s.shots : [])

/** แก้ได้เฉพาะ say ของช็อตที่ระบุ และรับเฉพาะบรรทัดที่ไม่สร้างปัญหาใหม่ */
export function applySayPatch(script: any, patch: any, allowed: Set<number>, facts: string) {
  let shots = shotsOf(script).map((x) => ({ ...x }))
  const changed: number[] = []
  const rejected: number[] = []
  for (const p of shotsOf(patch)) {
    const i = Number(p?.n) - 1
    const say = typeof p?.say === 'string' ? p.say.trim() : ''
    if (!shots[i] || !allowed.has(i + 1) || !say || say === shots[i].say) continue
    const next = shots.map((x, j) => (j === i ? { ...x, say } : x))
    const count = (l: Issue[]) => l.filter((x) => x.n === i + 1).length
    const before = checkScript(shots, facts), after = checkScript(next, facts)
    if (say.length > 160 || after.length > before.length || (count(after) && count(after) >= count(before))) { rejected.push(i + 1); continue }
    shots = next
    changed.push(i + 1)
  }
  return { script: { ...script, shots }, changed, rejected }
}

/** Apply a bounded full-script patch: metadata + selected shot dialogue/scene/timing; cast and shot count stay locked. */
export function applyScriptPatch(script: any, patch: any, allowed: Set<number>, facts: string) {
  const baseShots = shotsOf(script).map(x => ({ ...x }))
  const next: any = { ...script, shots: baseShots }
  const changed: number[] = []
  const rejected: number[] = []
  let metadataChanged = false
  const setText = (key: string, max: number) => {
    const value = typeof patch?.[key] === 'string' ? patch[key].trim() : ''
    if (value && value.length <= max && value !== next[key]) { next[key] = value; metadataChanged = true }
  }
  setText('title', 80); setText('hook', 180); setText('tone', 100); setText('caption', 180)
  if (['twist', 'takeaway', 'cliffhanger', 'question'].includes(patch?.ending) && patch.ending !== next.ending) { next.ending = patch.ending; metadataChanged = true }
  if (Array.isArray(patch?.hashtags)) {
    const tags = [...new Set(patch.hashtags.filter((x: unknown) => typeof x === 'string').map((x: string) => x.trim().replace(/^#/, '').slice(0, 30)).filter(Boolean))].slice(0, 10)
    if (tags.length && JSON.stringify(tags) !== JSON.stringify(next.hashtags)) { next.hashtags = tags; metadataChanged = true }
  }
  for (const p of shotsOf(patch)) {
    const i = Number(p?.n) - 1
    if (!baseShots[i] || !allowed.has(i + 1)) continue
    const candidate = { ...next.shots[i] }
    if (typeof p.say === 'string' && p.say.trim().length >= 8 && p.say.trim().length <= 160) candidate.say = p.say.trim()
    // รหัสฉาก (เช่น living_room_night) ห้ามถูกแทนด้วยประโยคบรรยาย ไม่งั้นฉากหลังเพี้ยน
    // ชื่อฉากแบบรหัสอังกฤษ (house_yard_day) แทนด้วยชื่อไทยสั้นๆ ได้ (ทำให้แก้ scene_variety ได้จริง) แต่ห้ามเป็นประโยคบรรยายยาว
    const newScene = typeof p.scene === 'string' ? p.scene.trim() : ''
    const shortName = newScene.length >= 2 && newScene.length <= 30 && newScene.split(/\s+/).length <= 4
    if (newScene && shortName) candidate.scene = newScene
    if (Number.isFinite(p.sec) && p.sec >= 1 && p.sec <= 20) candidate.sec = p.sec
    if (JSON.stringify(candidate) === JSON.stringify(next.shots[i])) continue
    const trial = next.shots.map((x: any, j: number) => j === i ? candidate : x)
    if (checkScript(trial, facts).length > checkScript(next.shots, facts).length) { rejected.push(i + 1); continue }
    next.shots = trial
    changed.push(i + 1)
  }
  return { script: next, changed, rejected, metadataChanged }
}

const TABLE = 'CREATE TABLE IF NOT EXISTS brain_reports (id TEXT PRIMARY KEY, t TEXT NOT NULL, data TEXT NOT NULL)'

export function reportStore(db: DB) {
  return {
    async put(r: { id: string; at: string }) {
      await db.prepare(TABLE).run()
      await db.prepare('INSERT OR REPLACE INTO brain_reports (id,t,data) VALUES (?,?,?)').bind(r.id, r.at, JSON.stringify(r)).run()
      await db.prepare('DELETE FROM brain_reports WHERE id NOT IN (SELECT id FROM brain_reports ORDER BY t DESC LIMIT 100)').run()
    },
    async list(limit = 20) {
      await db.prepare(TABLE).run()
      const { results } = await db.prepare('SELECT data FROM brain_reports ORDER BY t DESC LIMIT ?').bind(limit).all<{ data: string }>()
      return results.map((x) => JSON.parse(x.data))
    },
  }
}

/** บันทึกรายงานไม่สำเร็จไม่ทำให้การสร้างบทล้ม */
export async function saveReport(db: DB, id: string, prompt: string, r: BrainReport) {
  try {
    await reportStore(db).put({ ...slimReport(r, { id, prompt }), applied: r.applied.slice(0, 60) })
  } catch (e) { console.error('Brain report', e) }
}
