import {
  ART_MODEL, SCRIPT_MODEL, DirectorError, PEOPLE, assertNarrationIntact, assertScriptIntact, buildProduction, mergeScriptPlan,
  mergeStagedPlan, parseRequest, reviewPlan, splitScript, validateRendererCompatibility, type Plan,
} from '../../shared/director'
import { VECTOR_MAX_TOKENS, buildVectorMessages, parseVectorPlan } from '../../shared/vector-scenes'
import { artMessages, parseArt, parseScript, scriptMessages } from '../../shared/directors'
import { BOOST_STORY_BUDGET, Budget, GENERATE_BUDGET, allot, capAi, messagesChars, GLM_CAP } from '../../shared/budget'
import { consume, readBoost, today } from '../../server/auth'
import { HttpError, guard, readJson, saveProject } from '../../server/lib'
import { logAi } from '../../server/usage'
import { pickGrammar, skillLint, skillRepair } from '../../shared/skill/direction'
import { brainSweep, getBrain, newReport, saveReport } from '../../server/brain-v3'
import { applyCraft, capFx, polishPlan, repairPlan, shotHints } from '../../shared/brain-v3/direct'
import { resolveLayout, checkLayout } from '../../shared/brain-v3/layout'
import { loadAutonomyContext, persistAutonomyOutcome } from '../../server/autonomy'

// POST /api/generate — GLM-5.3 คิดบท → DeepSeek ทำภาพ (+วาด SVG) → ด่านตรวจ/ซ่อมด้วยโค้ด (0 Neurons)
//   USER SCRIPT: บทเป็นของผู้ใช้ จึงเรียกแค่ DeepSeek
const ART_RESERVE = 280 // Neurons ที่กันไว้ให้ขั้นภาพ ก่อนให้ GLM-5.3 เขียนบท
const SCRIPT_MAX_TOKENS = 1600 // รวม token ที่ GLM-5.3 ใช้คิด
const ART_MAX_TOKENS = 4000
const MIN_SCRIPT_SHOTS = 14

export const onRequestPost = guard(async ({ request, env, user, waitUntil }, db) => {
  const req = parseRequest(await readJson(request, 16_000))
  if (!env.AI) throw new HttpError(503, 'not_configured', 'ยังไม่ได้ผูก Workers AI (binding ชื่อ AI)')
  const userMode = req.source === 'user'
  const segs = userMode ? splitScript(req.script!) : []
  const budget = new Budget((await readBoost(db, user!)) ? BOOST_STORY_BUDGET : GENERATE_BUDGET)
  const capped = capAi(env.AI, budget.total) // เพดานแข็ง: ทุกการเรียกโมเดลของเรื่องนี้ผ่านตัวนี้
  const report = newReport()

  let memory = ''
  try { memory = await loadAutonomyContext(db, user!.id, req) }
  catch (e) { console.warn('NOAR autonomy memory unavailable', e) }
  let hints = ''
  let cards: Awaited<ReturnType<ReturnType<typeof getBrain>['cards']>>
  try {
    // ความรู้จาก Brain ส่งให้ GLM-5.3 แค่นิดเดียวเพราะ input แพง ส่วนใหญ่ใช้ผ่านการ์ดในด่านโค้ด
    hints = (await brainSweep({ env, request, req, report, maxChars: 400 }) || '').slice(0, 400)
    if (memory) hints += `\n${memory.slice(0, 200)}`
    cards = await getBrain(env, request).cards()
  } catch (e) {
    console.error('NOAR Brain retrieval failed', e)
    throw new HttpError(503, 'brain_unavailable', 'โหลด NOAR Brain ไม่สำเร็จ ตรวจว่ามีไฟล์ public/brain/base.json และ deploy แล้ว')
  }
  const grammar = pickGrammar(`${req.topic} ${req.brief ?? ''} ${(req.script ?? '').slice(0, 1500)}`, req.genre)
  report.decisions.push(`skill_grammar:${grammar.id}`)

  const refund = await consume(db, user!, request, 'ai')
  await db.prepare('INSERT INTO usage (day,count) VALUES (?,1) ON CONFLICT(day) DO UPDATE SET count=count+1').bind(today()).run()

  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>()
  const writer = writable.getWriter()
  const enc = new TextEncoder()
  const send = (o: unknown) => { writer.write(enc.encode(JSON.stringify(o) + '\n')).catch(() => {}) }

  /** เรียกโมเดลแบบสตรีม บันทึก Neurons แล้วคืนข้อความ */
  const ask = async (model: string, messages: { role: string; content: string }[], cap: number, minOut: number, limit: number, temperature: number, marker: RegExp, onCount: (n: number) => void) => {
    const inChars = messagesChars(messages)
    const max = allot(model, limit, inChars, cap, minOut)
    if (!max) throw new DirectorError('over_budget', 'บทหรือข้อกำหนดยาวเกินงบ AI ต่อเรื่อง ลดความยาวแล้วลองใหม่')
    let r: unknown = await capped.run(model, { messages, max_tokens: max, max_completion_tokens: max, temperature, stream: true })
    let out = ''
    if (r instanceof ReadableStream) {
      const s = await readStream(r, marker, onCount)
      out = s.text
      r = { response: s.text, ...(s.usage ? { usage: s.usage } : {}) }
    } else out = String((r as any)?.response ?? (r as any)?.choices?.[0]?.message?.content ?? '')
    // ไม่มี usage = คิดเต็ม max เพราะ token ที่ใช้คิดไม่โผล่ในคำตอบ
    budget.record(model, inChars, r, 'x'.repeat(max * 2), max)
    return out
  }

  const work = async () => {
    const warnings: string[] = []
    try {
      // ── 1) GLM-5.3 คิดบท (บทของผู้ใช้: ล็อกตามต้นฉบับ ไม่เรียก) ──
      let title = req.topic, caption = ''
      let characters: { name: string; role: string }[] = []
      let script: { n: number; scene: string; say: string }[]
      if (userMode) {
        script = segs.map((s) => ({ n: s.n, scene: s.sceneHint ?? '', say: s.say }))
        characters = [...new Set(segs.map((s) => s.who).filter((x): x is string => !!x))].map((name) => ({ name, role: '' }))
      } else {
        send({ stage: 'creator', model: SCRIPT_MODEL, detail: 'GLM-5.3 กำลังคิดบท' })
        const text = await ask(SCRIPT_MODEL, scriptMessages(req, hints), SCRIPT_MAX_TOKENS, 700, Math.min(GLM_CAP, budget.left - ART_RESERVE), 0.8, /^S\|/gm, (shots) => send({ shots }))
        const draft = parseScript(text)
        if (draft.shots.length < MIN_SCRIPT_SHOTS) throw new DirectorError('invalid_plan', `GLM-5.3 เขียนได้ ${draft.shots.length} ช็อต (ต้องอย่างน้อย ${MIN_SCRIPT_SHOTS}) อาจเพราะงบหมดกลางบท`)
        script = draft.shots; characters = draft.characters; title = draft.title || req.topic; caption = draft.caption
        report.stages.push({ stage: 'script', model: SCRIPT_MODEL, valid: true })
        send({ stage: 'creator', model: SCRIPT_MODEL, detail: 'เขียนบทเสร็จ', neurons: budget.spent, budget: budget.total })
      }

      // ── 2) DeepSeek ทำภาพและวาด SVG ──
      send({ stage: 'visual', model: ART_MODEL, detail: 'DeepSeek กำลังจัดภาพและวาดของประกอบ', visuals: 0 })
      const artText = await ask(ART_MODEL, buildVectorMessages(script.map((x) => x.say)), VECTOR_MAX_TOKENS, 1500, budget.left, 0.4, /"bg":/g, (visuals) => send({ visuals }))
      const vector = parseVectorPlan(artText, script.length)
      // ภาพมาจาก SVG ของ DeepSeek ส่วนแผนช็อตเดิมให้โค้ดเติมค่าเริ่มต้น
      const directed: ReturnType<typeof parseArt> = { ...parseArt(''), shots: new Map(), art: {}, cast: [] }
      report.stages.push({ stage: 'visual', model: ART_MODEL, valid: true })
      report.decisions.push(`vector_art:${Object.keys(vector.art).length}`)

      const cast = directed.cast.filter((c, i, a) => a.findIndex((x) => x.model === c.model) === i)
      let raw: unknown
      if (userMode) {
        const merged = mergeScriptPlan({
          title: req.topic, caption: req.topic,
          characters: cast,
          shots: segs.map((s) => ({ ...(directed.shots.get(s.n) ?? {}), n: s.n, scene: s.sceneHint || String(directed.shots.get(s.n)?.bg ?? '') })),
        }, segs, req)
        raw = { ...merged.raw, art: directed.art }
      } else {
        const merged = mergeStagedPlan(
          { title, hook: script[0].say, tone: '', caption, hashtags: [], look: 'comic', characters: cast.filter((c) => PEOPLE.includes(c.model)).map((c) => ({ ...c, role: characters.find((x) => x.name === c.name)?.role ?? '' })), shots: script.map((s) => ({ sec: 5, scene: s.scene, say: s.say })) },
          [{ shots: [...directed.shots.values()] }],
        )
        raw = { ...merged.raw, art: directed.art }
      }

      // ── 3) ด่านโค้ด 0 Neurons: การ์ดความรู้ กล้อง/แสง/HUD ซ่อมข้อผิดพลาด กฎ skill และเลย์เอาต์ ──
      send({ stage: 'review', model: 'NOAR Quality Gate', detail: 'ตรวจและซ่อมภาพด้วยโค้ด', neurons: budget.spent, budget: budget.total })
      const built = buildProduction(raw, req, userMode ? 1 : MIN_SCRIPT_SHOTS, undefined, !userMode, (p: Plan) => {
        const applied = applyCraft(p, shotHints(p.shots, cards))
        const polished = polishPlan(applied.plan)
        const repaired = repairPlan(polished.plan)
        const before = skillLint(repaired.plan, grammar)
        const skilled = skillRepair(repaired.plan, grammar)
        report.decisions.push(`skill_rules:${grammar.id}:issues_${before.issues.length}_to_${skillLint(skilled.plan, grammar).issues.length}`)
        const laid = resolveLayout(skilled.plan, userMode)
        report.applied.push(...applied.changes, ...polished.changes, ...repaired.changes, ...skilled.changes, ...laid.changes.map((c) => ({ ...c, rule: `layout: ${c.rule}` })))
        return capFx(laid.plan)
      })
      const production = built.production
      production.vector = vector
      warnings.push(...built.warnings)
      if (userMode) assertScriptIntact(req.script!, production)
      else assertNarrationIntact(production.plan, production)
      const finalReview = reviewPlan(production.plan)
      const rendererCheck = validateRendererCompatibility(production.plan)
      report.stages.push({ stage: 'renderer_reality_check', valid: rendererCheck.errors.length === 0, issues: rendererCheck.errors, notes: rendererCheck.notes })
      const lay = checkLayout(production.plan)
      warnings.push(...finalReview.notes, ...rendererCheck.notes, ...lay.notes)
      production.meta.neurons = budget.summary()
      const issues = [...finalReview.visual, ...rendererCheck.errors]
      production.meta.quality = { reviewed: !issues.length, issues, notes: ['ตรวจด้วยโค้ดเท่านั้น ไม่มี AI ตรวจบท', ...finalReview.notes, ...rendererCheck.notes] }

      const id = crypto.randomUUID()
      let saved = true
      try {
        await saveProject(db, id, production)
        await db.prepare('INSERT INTO owners (project,user) VALUES (?,?)').bind(id, user!.id).run()
      } catch (e) {
        console.error('save', e)
        saved = false
        warnings.push('บันทึกโปรเจกต์ไม่สำเร็จ ให้กดบันทึกอีกครั้งที่หน้า Story Setup')
      }
      await saveReport(db, id, req.topic, report)
      try { await persistAutonomyOutcome(db, user!.id, production, { score: report.final?.total, issues, notes: production.meta.quality.notes }) }
      catch (e) { console.warn('NOAR self-learning persistence failed; production remains saved', e) }
      await logAi(db, { user: user!.id, kind: 'story', project: id, source: req.source ?? 'ai', neurons: budget.spent, steps: budget.steps, day: today() })
      send({ done: { id, saved, production, warnings } })
    } catch (e) {
      console.error('Workers AI', e)
      await refund()
      await logAi(db, { user: user!.id, kind: 'story_failed', source: req.source ?? 'ai', neurons: budget.spent, steps: budget.steps, day: today() })
      const detail = String(e instanceof Error ? e.message : e).slice(0, 200)
      send({ error: e instanceof DirectorError ? e.message : `เรียก Workers AI ไม่สำเร็จ (โมเดลนี้ต้องใช้ Workers Paid หรือเครดิต AI Gateway): ${detail}` })
    } finally {
      writer.close().catch(() => {})
    }
  }
  waitUntil(work())
  return new Response(readable, { headers: { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store' } })
})

/** อ่าน SSE ของ Workers AI รวมเป็นข้อความเดียว นับช็อตที่เขียนแล้ว และเก็บ usage (ถ้ามี) */
async function readStream(stream: ReadableStream, marker: RegExp, onShots: (n: number) => void) {
  const reader = stream.getReader()
  const dec = new TextDecoder()
  let buf = '', text = '', shots = 0
  let usage: unknown
  for (;;) {
    const { done, value } = await reader.read()
    buf += done ? '\n' : dec.decode(value, { stream: true })
    const lines = buf.split('\n')
    buf = lines.pop()!
    for (const line of lines) {
      const data = line.replace(/^data:\s*/, '').trim()
      if (!data || data === '[DONE]') continue
      let j: any
      try { j = JSON.parse(data) } catch { continue }
      if (j.usage) usage = j.usage
      text += j.response ?? j.choices?.[0]?.delta?.content ?? ''
    }
    const n = text.match(marker)?.length ?? 0
    if (n > shots) onShots((shots = n))
    if (done) return { text, usage }
  }
}

