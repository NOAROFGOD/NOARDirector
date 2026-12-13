// ต่อ NOAR Brain เข้ากับ /api/generate
//   Think    = GLM อ่านการ์ดของขั้น think แล้วส่งบันทึกให้ Gemma (generate.ts)
//   Create   = Gemma เขียนบทโดยมีการ์ดของขั้น create
//   Critique = โค้ดตรวจ (quality.ts) + GLM ตรวจตามการ์ด
//   Revise   = Gemma แก้เฉพาะช็อตที่มีปัญหา
//   QA       = ตรวจซ้ำรายช็อต ทิ้งการแก้ที่ทำให้แย่ลง และให้ GLM ให้คะแนนซ้ำเมื่องบพอ
// ขั้นตรวจ/แก้ล้มได้โดยใช้บทเดิม ส่วนคลังโหลดไม่ได้ = ไม่สร้างบท
import { createBrain, formatBrainContext } from '../shared/brain-v3/retrieve.js'
import { slimReport } from '../shared/brain-v3/admin.js'
import { checkScenes, checkScript, checkStory, dropDuplicateTail, repairScenes, type Issue } from '../shared/brain-v3/quality'
import { Budget, allot, messagesChars } from '../shared/budget'
import { ASSISTANT_MODEL, MODEL, readAiResponse, type DirectorRequest } from '../shared/director'
import type { Env } from './lib'

type DB = NonNullable<Env['DB']>
const CALL_TIMEOUT_MS = 45_000 // เดิม 90 วิ x หลายรอบ x retry ทำให้บทค้างเป็นสิบนาที
const REVIEW_DEADLINE_MS = 170_000 // เพดานเวลารวมของ Critique/Revise ทั้งขั้น เกินแล้วส่งฉบับที่ดีที่สุดที่มี
const REVIEW_NEURON_CAP = 320 // 150 ไม่พอรอบยืนยันคะแนน (log: neuron_budget) // เพดาน Neurons รวมของ Critique/Revise ทั้งขั้น (เดิมไม่จำกัด จึงวนกินจนเกิน 1,000)
const REVIEW_MAX_ROUNDS = 2 // Critique → Revise → Critique ยืนยัน (เดิม 3 รอบ x 3 คำขอ)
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

/** ให้ AI ระบุช่องว่างความรู้เอง แล้วค้นคลังสมองหลักตามคำถามนั้นก่อนเริ่มสร้างบท. */
export async function autonomousBrainExplore(o: {
  env: Env; request: Request; req: DirectorRequest; model: string; budget: Budget;
  report: BrainReport; seedKnowledge: string; maxChars?: number;
}) {
  const { env, request, req, model, budget, report, seedKnowledge } = o
  const topic = [req.topic, req.genre, req.brief].filter(Boolean).join(' | ')
  const messages = [
    { role: 'system', content: 'คุณคือ NOAR Brain Researcher หน้าที่คือระบุคำถามความรู้ที่ควรค้นจากไฟล์สมองหลักเพื่อทำงานชิ้นนี้ให้ดีขึ้น ไม่ต้องเปิดเผย chain-of-thought ไม่ต้องตอบคำถามเอง ให้ส่งเฉพาะคำค้น/คำถามที่ค้นได้จริงและแตกต่างกัน ตอบ JSON เท่านั้น: {"questions":["..."]}. เลือก 3-5 คำถาม ครอบคลุมเฉพาะสิ่งที่ยังขาด เช่น โครงเรื่อง จิตวิทยาตัวละคร บริบทไทย บทสนทนา ภาพ/ฉาก/พร็อพ/กล้อง/เสียง ตามความเหมาะสม ห้ามถามกว้างหรือซ้ำกัน' },
    { role: 'user', content: `โจทย์: ${topic}

ความรู้ที่ระบบหยิบมาเบื้องต้น:
${seedKnowledge.slice(0, 4200)}

ระบุคำถามสำหรับค้นต่อใน NOAR Brain` },
  ]
  const chars = messagesChars(messages)
  const max = allot(model, budget.left, chars, 1200, 120)
  if (!max) {
    report.decisions.push('brain_exploration_skipped:no_neuron_capacity')
    return ''
  }
  let result: any
  try {
    // GLM เปิด thinking แล้วใช้ token หมดก่อนตอบ (ได้ content ว่าง = ai_empty) จึงปิด thinking และลองใหม่ 1 ครั้งแบบไม่บังคับ json_object
    const attempt = async (strict: boolean) => {
      const r: any = await env.AI!.run(model, {
        messages, ...(strict ? { response_format: { type: 'json_object' } } : {}),
        chat_template_kwargs: { enable_thinking: false }, max_completion_tokens: max, max_tokens: max,
        temperature: 0.4,
      })
      const raw = r?.response ?? r?.choices?.[0]?.message?.content ?? ''
      budget.record(model, chars, r, typeof raw === 'string' ? raw : JSON.stringify(raw), max)
      return r
    }
    result = await attempt(true)
    let parsed: any
    try { parsed = readAiResponse(result) }
    catch (e) {
      if (!['ai_empty', 'ai_invalid_json'].includes((e as { code?: string }).code ?? '')) throw e
      report.decisions.push(`brain_exploration_retry:${(e as { code?: string }).code}`)
      result = await attempt(false)
      parsed = readAiResponse(result)
    }
    const questions = Array.isArray(parsed?.questions)
      ? [...new Set(parsed.questions.map((q: unknown) => String(q || '').trim()).filter((q: string) => q.length >= 5 && q.length <= 180))].slice(0, 5)
      : []
    if (!questions.length) {
      report.decisions.push('brain_exploration_no_valid_questions')
      return ''
    }
    const found = await getBrain(env, request).retrieve(
      { prompt: `${topic} ${questions.join(' ')}`, genre: req.genre },
      { stage: 'explore' },
    )
    const { text, ids } = formatBrainContext(found, { maxChars: o.maxChars ?? 5200 })
    report.brainUsage.push({ stage: 'autonomous_explore', model, questions, ms: found.summary.ms, items: ids })
    report.decisions.push(`brain_exploration_questions:${questions.length};unique_knowledge:${ids.length}`)
    return ids.length ? text : ''
  } catch (e) {
    report.decisions.push(`brain_exploration_failed:${(e as Error).message}`)
    // การสำรวจเป็นส่วนเสริม: หากล้มเหลวให้ใช้ความรู้พื้นฐานต่อ ไม่ทำให้ระบบสร้างบทหยุดทั้งงาน
    return ''
  }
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

/** Critique → Revise → QA บนบทของ AI CREATOR คืนบทเดิมเสมอถ้ามีปัญหาใดๆ */
export async function reviewScript(o: {
  env: Env; request: Request; req: DirectorRequest; script: any
  budget: Budget; reserve: number; report: BrainReport
}): Promise<any> {
  const { env, request, req, script, budget, report } = o
  const t0 = Date.now()
  const spent0 = budget.spent
  // ส่วนที่ใช้ได้โดยไม่กินงบจัดภาพ และไม่เกินเพดานของขั้นตรวจบทนี้
  const spare = () => Math.min(budget.total - o.reserve - budget.spent, REVIEW_NEURON_CAP - (budget.spent - spent0))
  const checks = (shots: any[]): Issue[] => [...checkScript(shots, facts), ...checkStory(shots, facts), ...checkScenes(shots, (script as any)?.ending)]
  const facts = [req.topic, req.brief].filter(Boolean).join(' ')

  const askOnce = async (model: string, system: string, user: string, cap: number, minOut: number): Promise<any> => {
    const messages = [{ role: 'system', content: system }, { role: 'user', content: user }]
    const chars = messagesChars(messages)
    const max = allot(model, spare(), chars, cap, minOut)
    if (!max) throw new Error('neuron_budget')
    let timer: ReturnType<typeof setTimeout> | undefined
    let recorded = false
    try {
      const r: any = await Promise.race([
        env.AI!.run(model, {
          messages, response_format: { type: 'json_object' }, chat_template_kwargs: { enable_thinking: false },
          max_completion_tokens: max, max_tokens: max, temperature: 0.3,
        }),
        new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('timeout')), CALL_TIMEOUT_MS) }),
      ])
      const out = r?.response ?? r?.choices?.[0]?.message?.content ?? ''
      budget.record(model, chars, r, typeof out === 'string' ? out : JSON.stringify(out), max)
      recorded = true
      return readAiResponse(r)
    } catch (e) {
      if (!recorded) budget.record(model, chars, null, 'x'.repeat(max), max) // ไม่รู้ว่าใช้ไปเท่าไร คิดกรณีแย่สุด
      throw e
    } finally {
      clearTimeout(timer)
    }
  }
  // คำตอบภาษาไทยยาวมักถูกตัดกลาง JSON: เผื่อ token มากขึ้น และลองใหม่ 1 ครั้ง
  const ask = async (model: string, system: string, user: string, cap: number, minOut: number): Promise<any> => {
    try { return await askOnce(model, system, user, Math.max(cap, 2000), minOut) }
    catch (e) {
      if ((e as { code?: string }).code !== 'ai_invalid_json') throw e // timeout/งบหมด = ไม่ลองซ้ำ (ลองซ้ำคือสาเหตุที่เคยกินเวลา 600 วิ)
      return await askOnce(model, system + ' ตอบสั้นที่สุด: problem และ fix ข้อละไม่เกิน 60 ตัวอักษร ห้ามมีข้อความนอก JSON', user, 2800, minOut)
    }
  }
  // ต้องมีคะแนนครบทั้ง 18 เกณฑ์ ไม่งั้นถือว่าไม่มีคะแนน (กันกรณีตอบมาแค่ 2-3 เกณฑ์แล้วค่าเฉลี่ยพุ่งเป็น 5)
  const scoreOf = (c: any) => {
    const v = CRITERIA.map((k) => Number(c?.scores?.[k]))
    if (!v.every((x) => Number.isFinite(x) && x >= 0 && x <= 5)) return undefined
    return +(v.reduce((a, x) => a + x, 0) / v.length).toFixed(2)
  }
  const lines = (s: any) => shotsOf(s).map((x, i) => `${i + 1}. [${x?.scene ?? ''}] ${x?.say ?? ''}`).join('\n')

  let current = script // ฉบับล่าสุดที่ดีขึ้นแล้ว ใช้ส่งงานแม้คะแนนไม่ถึงเกณฑ์
  { // ซ่อมฉากด้วยโค้ดก่อนตรวจ (0 Neurons): ติดฉากเดียว/ชื่อรหัส → ตั้งชื่อฉากไทยจากเนื้อบท
    const fx = repairScenes(shotsOf(current), (current as any)?.ending)
    if (fx.changed) { current = { ...current, shots: fx.shots }; report.decisions.push(`scenes_repaired_by_code:${fx.distinct}`) }
  }
  let lastTotal: number | undefined // คะแนนล่าสุดจากผู้ตรวจจริง (ไม่ใช้คะแนน re-score ที่ให้เองหลังแก้ ซึ่งเคยทำให้ log ขัดกัน 4.94 vs 2.28)
  try {
    let previousSignature = ''
    const maxRounds = REVIEW_MAX_ROUNDS
    for (let round = 1; round <= maxRounds; round++) {
      if (Date.now() - t0 > REVIEW_DEADLINE_MS) throw new Error(`หมดเวลาตรวจบท (${Math.round((Date.now() - t0) / 1000)} วิ) ส่งฉบับล่าสุดแทนการรอต่อ`)
      const hard = checks(shotsOf(current))
      const signature = hard.map(x => `${x.n}:${x.code}`).sort().join('|')
      let guide = ''
      let critique: any
      try {
        guide = await knowledge(env, request, req, 'critique', ASSISTANT_MODEL, 3000, report)
        const critic = (model: string) => ask(
          model,
          'คุณคือ NOAR Lead Story Critic ในการประชุมกับผู้เขียนบท ให้คะแนน 0-5 อย่างเข้มงวด ตรวจทุกเกณฑ์ 18 ด้าน สเกล 0=ไม่มีเลย 1=แย่มาก 2=อ่อน 3=ใช้ได้ 4=ดี 5=ยอดเยี่ยม แยกปัญหาที่แก้ได้จริง ห้ามชมเพื่อเอาใจ และห้ามสร้างข้อเท็จจริงใหม่ ตอบ JSON เท่านั้น',
          `${guide}\n\nรอบตรวจ: ${round}/${maxRounds}\nหัวข้อ: ${facts}\nบท:\n${lines(current)}\n\nเกณฑ์: ${CRITERIA.join(', ')}\nตอบ: {"scores":{},"issues":[{"n":1,"problem":"","fix":""}]} ปัญหาไม่เกิน 8 ข้อ ระบุเลขช็อต`,
          1300, 350,
        )
        try {
          critique = await critic(ASSISTANT_MODEL)
        } catch (e) {
          // ผู้ตรวจหลักค้าง: ลองผู้ตรวจสำรอง 1 ครั้ง (ยังอยู่ใต้ REVIEW_DEADLINE_MS)
          if ((e as Error).message !== 'timeout') throw e
          report.decisions.push(`critique_timeout_round_${round}_fallback_writer_model`)
          critique = await critic(MODEL)
        }
      } catch (e) {
        report.decisions.push(`critique_failed_round_${round}:${(e as Error).message}`)
        throw new Error(`Critique รอบ ${round} ไม่สำเร็จ จึงไม่อนุญาตให้ถือว่าบทผ่าน: ${(e as Error).message}`)
      }
      const requiredScores = CRITERIA.every((k) => typeof critique?.scores?.[k] === 'number' && Number.isFinite(critique.scores[k]) && critique.scores[k] >= 0 && critique.scores[k] <= 5)
      if (!requiredScores || !Array.isArray(critique?.issues)) throw new Error('Critique JSON ขาดคะแนนหรือรายการ issues')
      for (const x of critique.issues) {
        if (!Number.isInteger(Number(x?.n)) || Number(x.n) < 1 || Number(x.n) > shotsOf(current).length || !String(x.problem ?? '').trim() || !String(x.fix ?? '').trim())
          throw new Error('Critique JSON มี issue ผิดรูปแบบหรือเลขช็อตไม่ถูกต้อง')
      }
      const soft: Issue[] = critique.issues.slice(0, 8).map((x: any) => ({ n: Number(x.n), code: 'critic', problem: String(x.problem).slice(0, 160), fix: String(x.fix).slice(0, 160) }))
      const issues = [...hard.slice(0, 10), ...soft]
      const total = scoreOf(critique)
      lastTotal = total
      report.stages.push({ stage: 'critique', round, total, scores: critique?.scores, issues: issues.map((x) => ({ criterion: `ช็อต ${x.n} ${x.code}`, problem: x.problem, fix: x.fix })) })
      // ผู้ตรวจ AI มักติเล็กน้อยเสมอ: ผ่านได้ถ้าโค้ดไม่พบปัญหาและคะแนนสูงพอ
      if (total !== undefined && ((!hard.length && total >= 3.5) || (round > 1 && !hard.length && total >= 3.2))) {
        report.final = { label: round === 1 ? 'passed' : 'iteratively_revised', total }
        report.decisions.push(`script_quality_passed_round_${round}`)
        return current
      }
      if (!issues.length) throw new Error(`คะแนนบทต่ำกว่าเกณฑ์ (${total ?? 'ไม่มีคะแนน'}) แต่ Critique ไม่ระบุจุดแก้ที่ตรวจสอบได้`)
      if (round === maxRounds) throw new Error(`บทไม่ผ่านหลัง Revision ${maxRounds} รอบ; คะแนนล่าสุด ${total ?? 'ไม่ทราบ'}`)
      if (signature && signature === previousSignature) throw new Error('Script QA หยุดเพราะพบรูปแบบปัญหาเดิมซ้ำและไม่มีความคืบหน้า')
      previousSignature = signature

      const targets = new Set(issues.map((x) => x.n))
      const say = shotsOf(current)
      const patch = await ask(
        MODEL,
        'คุณคือผู้เขียนบทภาษาไทยระดับมืออาชีพ แก้ทั้งโครงเรื่องและข้อความเฉพาะจุดตามการประชุม Critic แก้ metadata ได้ (title/hook/tone/ending/caption/hashtags) และแก้เฉพาะช็อตที่ระบุ (say/scene/sec) ห้ามเพิ่ม/สลับช็อต ห้ามเปลี่ยนตัวละคร ช็อตที่ถูกระบุว่า duplicate ต้องเขียนใหม่เป็นเหตุการณ์/ข้อมูลที่ยังไม่เคยพูดในช็อตก่อนหน้า (ห้ามคัดลอกหรือเรียบเรียงของเดิม) และช็อตสุดท้ายต้องปิดเรื่องตาม ending ห้ามเพิ่มข้อเท็จจริง ตัวเลข หรือแหล่งอ้างอิงใหม่ รักษาเหตุและผล ตอบ JSON เท่านั้น',
        `${guide}\n\nหัวข้อ: ${facts}\nบทเต็ม:\n${lines(current)}\n\nข้อสรุปจากการประชุมรอบ ${round}:\n${issues.map((x) => `ช็อต ${x.n} "${say[x.n - 1].say}": ${x.problem} → ${x.fix}`).join('\n')}\n\nปรับ metadata และช็อตที่จำเป็นเท่านั้น ตอบ: {"title":"","hook":"","ending":"","shots":[{"n":1,"say":"","scene":"","sec":4}]}`,
        1800, 250,
      )
      const fixed = applyScriptPatch(current, patch, targets, facts)
      report.stages.push({ stage: 'revise', round, valid: fixed.changed.length > 0 || fixed.metadataChanged, changed: fixed.changed, rejected: fixed.rejected, metadataChanged: fixed.metadataChanged })
      if (fixed.rejected.length) report.decisions.push(`qa_rejected_round_${round}_shots_${fixed.rejected.join(',')}`)
      if (!fixed.changed.length && !fixed.metadataChanged) throw new Error(`Revision รอบ ${round} ไม่สามารถแก้ปัญหาที่ Critique พบได้`)

      // QA ด้วยโค้ดล้วน (0 Neurons): รับการแก้เมื่อมีช็อตถูกแก้จริงและปัญหาที่โค้ดตรวจได้ไม่เพิ่ม
      // ผู้ตรวจ AI รอบถัดไปจะเป็นคนยืนยันคะแนนจริง จึงไม่ให้โมเดลให้คะแนนตัวเองซ้ำอีกรอบ
      const left = checks(shotsOf(fixed.script))
      const worse = left.length > hard.length
      const improved = !worse && fixed.changed.length > 0
      report.stages.push({ stage: 'qa', round, total: undefined, qa: [{ id: 'code_checks', pass: !worse, detail: `${hard.length} → ${left.length}` }] })
      if (!improved) throw new Error(`Revision รอบ ${round} ไม่ทำให้คุณภาพดีขึ้น จึงไม่รับการแก้ไข`)
      current = fixed.script
      report.decisions.push(`revision_kept_round_${round}_shots_${fixed.changed.join(',')};metadata_${fixed.metadataChanged};code_issues_${hard.length}_to_${left.length}`)
    }
    throw new Error('Script QA จบโดยไม่ผ่านเกณฑ์')
  } catch (e) {
    console.error('Brain review', e)
    report.error = (e as Error).message
    // ซ่อมด้วยโค้ดก่อนส่งงาน: ตัดช็อตท้ายที่เป็นสำเนาของช็อตต้นเรื่อง (padding) แทนการส่งบทวนลูป
    const trimmed = dropDuplicateTail(shotsOf(current), facts)
    if (trimmed.dropped.length) {
      current = { ...current, shots: trimmed.shots }
      report.decisions.push(`duplicate_tail_dropped_shots_${trimmed.dropped.join(',')}`)
    }
    report.final = { label: 'below_gate', total: lastTotal }
    report.decisions.push('script_delivered_below_gate')
    return current // ไม่ทิ้งงานที่เสีย Neurons ไปแล้ว แต่ติดป้ายชัดว่าไม่ผ่านเกณฑ์
  }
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
