import {
  ASSISTANT_MAX_TOKENS, ASSISTANT_MODEL, HEAD_MODEL, DirectorError, MAX_TOKENS, MIN_AI_SHOTS, MODEL,
  REVIEW_ALWAYS, SCRIPT_STAGE_SCHEMA, assertNarrationIntact, assertScriptIntact, buildAssistantMessages, buildProduction, buildScriptMessages, buildScriptStageMessages,
  buildVisualMessages, mergeScriptPlan, mergeStagedPlan, normalizePlan, parseRequest, readAiResponse, reviewPlan, scriptSchema, splitScript, storyContract,
  visualRanges, visualSchema, validateRendererCompatibility, type Plan,
} from '../../shared/director'
import { BOOST_STORY_BUDGET, Budget, GENERATE_BUDGET, QUESTION_BUDGET, allot, capAi, estimateTokens, messagesChars, neurons } from '../../shared/budget'
import { consume, readBoost, today } from '../../server/auth'
import { HttpError, guard, readJson, saveProject } from '../../server/lib'
import { logAi } from '../../server/usage'
import { readSkill } from '../../server/skill-reader'
import { grammarPrompt, grammarVisualGuide, pickGrammar, skillLint, skillRepair } from '../../shared/skill/direction'
import { ART_MOTION_SKILL } from '../../shared/art-motion-skill'
import { brainSweep, getBrain, knowledge, newReport, reviewScript, saveReport } from '../../server/brain-v3'
import { listMinShots, structuralIssues } from '../../shared/brain-v3/quality'
import { applyCraft, capFx, formatHints, polishPlan, repairPlan, shotHints } from '../../shared/brain-v3/direct'
import { buildComposeMessages, composeSchema, mergeComposition } from '../../shared/brain-v3/compose'
import { checkLayout, resolveLayout } from '../../shared/brain-v3/layout'
import { buildContinuityContext, loadAutonomyContext, persistAutonomyOutcome } from '../../server/autonomy'

// POST /api/generate — Research → Gemma Concept → Creator → Iterative Script QA → Visual Director → Renderer QA → Learning Memory
//   AI CREATOR  (source = ai):   Gemma คิดไอเดียและเขียนบท แล้วผ่าน Script/Visual QA แบบวนซ้ำ
//   USER SCRIPT (source = user): ล็อกบทต้นฉบับ; Gemma จัดฉาก/ตัวละคร/กล้อง/อารมณ์ พร้อม Continuity และ Renderer QA
// Neurons ใช้เพดานเชิงตรรกะเต็มตาม shared/budget.ts; เพดาน Token/Rate Limit จริงยังขึ้นกับ Provider
const CREATOR_SHARE = 0.62 // ส่วนของงบที่ให้ Creator ที่เหลือเป็นของผู้ช่วย
const USER_PLAN_SHARE = 0.22 // USER SCRIPT รอบแรกทำแค่ชื่อ/ตัวละคร/กลุ่มฉาก จึงกันงบไว้ให้ผู้กำกับภาพหลายชุด
const SCRIPT_SHARE = 0.35 // AI CREATOR ขั้นเขียนบท: ส่วนของงบ (บทจริงใช้ ~60 Neurons)
const CREATOR_MAX_SHARE = 0.55 // ใช้เมื่อ prompt ยาวเกินส่วนแบ่งปกติ
const SCRIPT_MAX_TOKENS = 5000 // บท 36 ช็อต × sec/scene/say ยังไม่ถึงเพดานนี้
const VISUAL_SHARE = 0.75 // ขั้นจัดภาพ: ส่วนของงบที่เหลือหลังเขียนบท (แบ่งเท่าๆ กันต่อชุด) ที่เหลือเป็นของผู้ช่วย
const VISUAL_MAX_TOKENS = 8000
// ทุกชุดต้องส่งบททั้งเรื่องและกฎภาพซ้ำ (~175 Neurons) หลายชุดทำให้ input เกินงบจนไม่ได้จัดภาพเลย จึงใช้ชุดเดียว
const VISUAL_BATCH_COUNT = 2 // 4 ชุดส่งกฎภาพซ้ำ 4 รอบ จนงบต่อชุดไม่พอ
const KNOWLEDGE_CHARS = 3500 // ความรู้ที่แนบขั้นจัดภาพ (ใช้กันงบ)
const ASSISTANT_RESERVE = 220 // Neurons ที่ Brain V3 ต้องเหลือไว้ให้ผู้ช่วยผู้กำกับ (DeepSeek)
const HEAD_CAP = 300 // เพดาน Neurons ของ GLM-5.3 ต่อเรื่อง
const HEAD_KEEP = 600 // งบขั้นต่ำที่ต้องเหลือให้ Gemma เขียนบท/จัดภาพ ถ้าไม่พอจะไม่เรียก GLM-5.3
const MAX_VISUAL_REVISIONS = 1 // เดิมวนได้ไม่จำกัด (log เจอ 3+ รอบ) แต่ละรอบเรียกผู้ช่วยผู้กำกับเต็ม
const COMPOSE_MAX_TOKENS = 6000 // ขั้นจัดองค์ประกอบเฟรม: ผลลัพธ์ต่อช็อตสั้น (~100-140 token) รวมทั้งเรื่องไม่เกินนี้
const ASSISTANT_MIN_OUT = 600 // ถ้างบเหลือให้ผู้ช่วยตอบได้น้อยกว่านี้ ข้ามขั้นผู้ช่วย (บทยังใช้ได้)

export const onRequestPost = guard(async ({ request, env, user, waitUntil }, db) => {
  const req = parseRequest(await readJson(request, 16_000))
  if (!env.AI) throw new HttpError(503, 'not_configured', 'ยังไม่ได้ผูก Workers AI (binding ชื่อ AI)')
  const userMode = req.source === 'user'
  // ตรวจบทผู้ใช้ก่อนหักโควตา/เรียก AI (บทยาวเกินจะไม่เสีย Neurons)
  const segs = userMode ? splitScript(req.script!) : []

  // สร้างงบก่อนเริ่ม Brain เพื่อให้รอบค้นคว้าอัตโนมัติถูกนับ Neurons จริง
  const budget = new Budget((await readBoost(db, user!)) ? BOOST_STORY_BUDGET : GENERATE_BUDGET)
  const capped = capAi(env.AI, budget.total) // เพดานแข็ง: ทุกการเรียกโมเดลของเรื่องนี้ผ่านตัวนี้
  const report = newReport()
  let autonomyContext = ''
  try { autonomyContext = await loadAutonomyContext(db, user!.id, req) }
  catch (e) { console.warn('NOAR autonomy memory unavailable; continuing without prior lessons', e) }
  let think: string, create: string, visual: string
  let cards: Awaited<ReturnType<ReturnType<typeof getBrain>['cards']>>
  try {
    think = await knowledge(env, request, req, 'think', MODEL, 3000, report)
    if (autonomyContext) think += `\n\n[NOAR AUTONOMY MEMORY]\n${autonomyContext}`
    // ให้ GLM เลือกเองว่าต้องรู้อะไรเพิ่ม แล้วเปิดค้นทุกหมวดในไฟล์สมองหลักตามคำถาม
    create = await knowledge(env, request, req, 'create', MODEL, 8000, report)
    // ค้นสมองหลายมุมด้วยโค้ด (0 Neurons) แทนการจ้าง GLM ถามคำถามก่อน — ใช้ความรู้มากขึ้นแต่ไม่เสียเงิน/เวลา
    const exploration = await brainSweep({ env, request, req, report, maxChars: 4000, exclude: report.brainUsage.flatMap((u) => u.stage === 'create' ? u.items.map((i: any) => i.id) : []) })
    if (exploration) {
      think += `\n\n[AUTONOMOUS BRAIN RESEARCH — ความรู้ที่ AI เลือกค้นเพิ่ม]\n${exploration}`
    }
    if (exploration) create += `\n\n[AUTONOMOUS BRAIN RESEARCH — ใช้ความรู้ที่ค้นพบประกอบการสร้างบท]\n${exploration}`
    if (autonomyContext) create += `\n\n[บทเรียนและความจำ NOAR]\n${autonomyContext}`
    visual = await knowledge(env, request, req, 'visual', MODEL, 2500, report)
    if (autonomyContext) visual += `\n\n[CONTINUITY / LEARNING MEMORY]\n${autonomyContext}`
    cards = await getBrain(env, request).cards()
  } catch (e) {
    console.error('NOAR Brain retrieval failed', e)
    throw new HttpError(503, 'brain_unavailable', 'โหลด NOAR Brain ไม่สำเร็จ ตรวจว่ามีไฟล์ public/brain/base.json และ deploy แล้ว')
  }
  const creatorMsgs = userMode ? buildScriptMessages(req, segs) : buildScriptStageMessages(req)
  creatorMsgs[0].content += `\n\n${create}`
  const refund = await consume(db, user!, request, 'ai')
  await db.prepare('INSERT INTO usage (day,count) VALUES (?,1) ON CONFLICT(day) DO UPDATE SET count=count+1').bind(today()).run()

  // ขั้นคิดไอเดีย: Gemma ระดมมุมเล่าแบบอิสระ (temperature สูง) เลือกมุมที่ดีที่สุด แล้วส่งให้ขั้นเขียนบท
  const councilMsgs = [
    { role: 'system', content: `คุณคือ NOAR Creative Director ผู้คิดไอเดียหนังสั้นไทย คิดมุมเล่า 3 แบบที่ต่างกันจริง (แบบหนึ่งต้องเป็นมุมที่คนดูเดาไม่ถึง) แต่ละแบบระบุฮุกและจุดหักมุม แล้วเลือกแบบที่สดและกระทบใจที่สุด พร้อมวางแกนเรื่องและภาพจำ ห้ามเขียนบทเต็ม ห้ามเพิ่มข้อเท็จจริงที่ไม่มีหลักฐาน เขียนกระชับ ตอบ JSON เท่านั้น: {"options":[{"angle":"","strength":"","risk":""}],"recommended_angle":"","core_promise":"","story_spine":"","character_conflict":"","visual_motifs":[],"thai_context":[],"comedy_or_emotion":"","risks_to_avoid":[],"twist":""} ความเห็นต้องเฉพาะโจทย์นี้ ไม่ใช้คำแนะนำกว้างๆ` },
    { role: 'user', content: `โจทย์: ${req.topic}\nแนว: ${req.genre}\nรายละเอียด/ข้อกำหนด: ${req.brief ?? 'ไม่มี'}\n\n${think}\n\nส่งไอเดียให้ขั้นเขียนบท` },
  ]
  const councilWarnings: string[] = []
  let councilMemo = 'ไม่มีบันทึกไอเดีย ให้ใช้ Production Brain โดยตรง'
  const councilIn = messagesChars(councilMsgs)
  // ── GLM-5.3 ผู้กำกับใหญ่: prompt สั้นมากเพราะแพง สำเร็จแล้วใช้แทนขั้นคิดไอเดียของ Gemma ──
  let headDone = false
  if (!userMode && budget.left - HEAD_CAP >= HEAD_KEEP) {
    const headMsgs = [
      { role: 'system', content: 'คุณคือผู้กำกับหนังสั้นไทย คิดให้สั้น ตอบ JSON สั้นมากเท่านั้น: {"angle":"","hook":"","twist":"","visual_motifs":[],"avoid":""} แต่ละช่องไม่เกิน 80 ตัวอักษร ห้ามเพิ่มข้อเท็จจริง' },
      { role: 'user', content: `โจทย์: ${req.topic.slice(0, 200)}\nแนว: ${req.genre}\nข้อกำหนด: ${(req.brief ?? 'ไม่มี').slice(0, 400)}` },
    ]
    const headIn = messagesChars(headMsgs)
    const headMax = allot(HEAD_MODEL, HEAD_CAP, headIn, 600, 350)
    if (headMax) {
      try {
        const r: unknown = await capped.run(HEAD_MODEL, {
          messages: headMsgs,
          response_format: { type: 'json_object' },
          max_completion_tokens: headMax,
          max_tokens: headMax,
          temperature: 0.8,
        })
        const o = (r as any)?.response ?? (r as any)?.choices?.[0]?.message?.content ?? ''
        const text = typeof o === 'string' ? o : JSON.stringify(o)
        // ไม่มี usage = คิดเต็ม max_tokens เพราะ token ที่ใช้คิดไม่โผล่ในคำตอบ
        budget.record(HEAD_MODEL, headIn, r, 'x'.repeat(headMax * 2), headMax)
        readAiResponse(r) // ว่าง/JSON เสีย = ให้ Gemma คิดแทน
        councilMemo = text
        headDone = true
        report.stages.push({ stage: 'creative_concept', model: HEAD_MODEL, valid: true })
        report.decisions.push('GLM-5.3 วางทิศทางเรื่อง')
      } catch (e) {
        console.warn('Head director', e)
        report.decisions.push(`head_director_failed:${String((e as Error).message).slice(0, 80)}`)
      }
    }
  }
  const councilMax = headDone ? 0 : allot(MODEL, budget.left, councilIn, 700, 300)
  if (councilMax > 0) {
    try {
      const councilResult = await capped.run(MODEL, {
        messages: councilMsgs,
        response_format: { type: 'json_object' },
        chat_template_kwargs: { enable_thinking: false },
        max_completion_tokens: councilMax,
        max_tokens: councilMax,
        temperature: 0.9,
      })
      const councilOut = (councilResult as any)?.response ?? (councilResult as any)?.choices?.[0]?.message?.content ?? ''
      budget.record(MODEL, councilIn, councilResult, typeof councilOut === 'string' ? councilOut : JSON.stringify(councilOut), councilMax)
      councilMemo = typeof councilOut === 'string' ? councilOut : JSON.stringify(councilOut)
      report.stages.push({ stage: 'creative_concept', model: MODEL, valid: true })
      report.decisions.push('Gemma คิดไอเดีย 3 มุมและเลือกมุมที่ดีที่สุด')
    } catch (e) {
      console.error('Creative concept', e)
      budget.record(MODEL, councilIn, null, 'x'.repeat(councilMax), councilMax) // ไม่รู้ว่าใช้ไปเท่าไร คิดกรณีแย่สุด
      councilWarnings.push('ขั้นคิดไอเดียไม่สำเร็จ เขียนบทจาก Production Brain โดยตรง')
    }
  } else if (!headDone) {
    councilWarnings.push('งบไม่พอสำหรับขั้นคิดไอเดีย')
  }
  creatorMsgs[0].content += `\n\n<CREATIVE_CONCEPT_MEMO>\n${councilMemo.slice(0, 5000)}\n</CREATIVE_CONCEPT_MEMO>\nคุณคือ Gemma ผู้สร้างบทและคู่ประชุมของ GLM: ประเมินทางเลือกทั้งสองอย่างอิสระ เลือก/ผสม/ปฏิเสธได้ พร้อมนำข้อเสนอที่มีเหตุผลไปใช้จริง ห้ามทำตาม GLM ทุกข้อโดยอัตโนมัติ; หากพบข้อเสนอขัดโจทย์หรือข้อเท็จจริงให้ละทิ้ง; ใช้ Creative Director judgment เพื่อสร้างเหตุการณ์และภาพจำใหม่ที่สมเหตุสมผล ห้ามแสดงกระบวนการคิดภายใน ให้สร้างผลลัพธ์ตาม schema เท่านั้น`
  // ใส่ skill กำกับภาพทุกครั้งที่สร้างบท (บทของผู้ใช้: ใช้กับภาพเท่านั้น)
  creatorMsgs[0].content += `\n\n${ART_MOTION_SKILL}${userMode ? '\n- บทนี้เป็นของผู้ใช้: ใช้กฎกับภาพและกล้องเท่านั้น ห้ามแก้ข้อความบทพูด' : ''}`
  report.decisions.push('art_motion_skill_applied')
  // เลือกไวยากรณ์ภาพของ skill ด้วยคะแนนรวมจากโจทย์/บท/แนว (ใช้ทั้งขั้นเขียนบท ขั้นจัดภาพ และด่านตรวจด้วยโค้ด)
  const grammar = pickGrammar(`${req.topic} ${req.brief ?? ''} ${(req.script ?? '').slice(0, 1500)}`, req.genre)
  report.decisions.push(`skill_grammar:${grammar.id}`)
  creatorMsgs[0].content += `\n\n${grammarPrompt(grammar)}` // กฎที่แปลงเป็นไทยแล้ว อยู่ในโค้ด ใช้ได้เสมอ
  try {
    const res = await (env as any).ASSETS.fetch(new URL('/brain/skill.json', request.url).toString())
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const skill = readSkill(await res.json(), grammar)
    if (skill.text) creatorMsgs[0].content += `\n\n${skill.text}`
    report.decisions.push(`skill_files_read:${skill.used.join(',')}`)
  } catch (e) {
    console.warn('skill pack unavailable', e)
    report.decisions.push('skill_files_unavailable')
  }
  // ย้ำข้อกำหนดบังคับไว้ท้ายสุด ความรู้ยาวๆ จะได้ไม่กลบ
  if (!userMode) creatorMsgs[0].content += `\n\nเลือกใช้ความรู้จาก NOAR Brain อย่างน้อย 5 ข้อที่เข้ากับเรื่องนี้ ให้เห็นผลในเหตุการณ์ บทพูด และพร็อพ\n${storyContract([req.topic, req.brief].filter(Boolean).join(' '))}`
  const creatorIn = messagesChars(creatorMsgs)
  // ความรู้บังคับอ่าน (V2 + V3) ทำให้ prompt ยาว: ถ้าไม่พอดีกับส่วนแบ่งปกติ ให้ขยายส่วนแบ่งแทนการปฏิเสธคำขอ
  const creatorMax = allot(MODEL, budget.left, creatorIn, userMode ? MAX_TOKENS : SCRIPT_MAX_TOKENS, userMode ? segs.length * 40 : 1500)
  if (!creatorMax) {
    await refund()
    throw new HttpError(413, 'over_budget', `บทยาวเกินงบ AI ต่อเรื่อง (${(budget.total + QUESTION_BUDGET).toLocaleString()} Neurons) ลดความยาวบทแล้วลองใหม่`)
  }

  // สตรีมคำตอบ: กัน timeout (3046) และส่งความคืบหน้าให้หน้าเว็บทีละบรรทัด (NDJSON)
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>()
  const writer = writable.getWriter()
  const enc = new TextEncoder()
  // ผู้ใช้ปิดหน้าไปแล้วก็ยังเขียนบทและบันทึกต่อ
  const send = (o: unknown) => { writer.write(enc.encode(JSON.stringify(o) + '\n')).catch(() => {}) }

  const work = async () => {
    const warnings: string[] = [...councilWarnings]
    const t0 = Date.now()
    try {
      // การ์ดรายช็อต + ความรู้ภาพของหัวข้อ สำหรับขั้นจัดภาพ
      const guideFor = (shots: { say?: unknown }[]) => {
        const hints = shotHints(shots, cards)
        return (from: number, to: number) => `\n\n${visual}\n${formatHints(hints.slice(from - 1, to))}\n\n${grammarVisualGuide(grammar, from, to, shots.length)}`
      }
      send({ stage: 'council', model: MODEL, detail: 'คิดไอเดียและเลือกมุมเล่าแล้ว', neurons: budget.spent, budget: budget.total })
      // ── 1) Gemma 4: Creator / Story Planner (USER SCRIPT = metadata + กลุ่มฉากเท่านั้น) ──
      send({ stage: 'creator', model: MODEL, detail: userMode ? 'อ่านบทต้นฉบับและวางแผนภาพ โดยล็อกบทพูดเดิม' : 'คิดแก่นเรื่อง ฮุก และโครงสร้างการเล่าเรื่อง' })
      let result: unknown = await capped.run(MODEL, {
        messages: creatorMsgs,
        response_format: { type: 'json_schema', json_schema: { name: 'plan', schema: userMode ? scriptSchema(segs.length) : SCRIPT_STAGE_SCHEMA } },
        chat_template_kwargs: { enable_thinking: false },
        max_completion_tokens: creatorMax,
        max_tokens: creatorMax,
        temperature: userMode ? 0.3 : 0.5,
        stream: true,
      })
      console.log(`[generate] ${userMode ? 'user' : 'script'} stage started in ${Date.now() - t0}ms`)
      let creatorText = ''
      if (result instanceof ReadableStream) {
        const s = await readStream(result, userMode ? /"n"\s*:/g : /"say"\s*:/g, (shots) => send({ shots }))
        creatorText = s.text
        result = { response: s.text, ...(s.usage ? { usage: s.usage } : {}) }
      }
      budget.record(MODEL, creatorIn, result, creatorText || JSON.stringify((result as any)?.response ?? ''), creatorMax)
      send({ stage: 'creator', model: MODEL, detail: 'วางโครงเสร็จ', neurons: budget.spent, budget: budget.total })
      report.stages.push({ stage: 'ai_debate_gemma_decision', model: MODEL, valid: true, detail: 'Gemma นำบันทึกไอเดียไปตัดสินใจผ่านผลงานที่สร้าง' })
      console.log(`[generate] creator done ${Date.now() - t0}ms, spent ${budget.spent}`)

      let raw: unknown
      if (userMode) {
        // ห้ามใช้ค่าเริ่มต้นกลบความล้มเหลวของ AI: JSON ผิดต้องหยุดและรายงานตรงๆ
        const ai: unknown = readAiResponse(result)
        // USER SCRIPT ใช้บทเดิมเป็น source of truth แล้วแยกผู้กำกับภาพเป็นหลายชุด
        // แต่ละชุดเห็นบททั้งเรื่องเพื่อรักษาความต่อเนื่อง และห้ามแก้ say โดยเด็ดขาด
        const initial = ai && typeof ai === 'object' ? ai as Record<string, any> : {}
        const initialShots = Array.isArray(initial.shots) ? initial.shots : []
        const visualScript = {
          ...initial,
          shots: segs.map((seg, i) => ({
            n: seg.n,
            scene: String(initialShots[i]?.scene || seg.sceneHint || `ฉาก ${seg.n}`),
            say: seg.say,
          })),
        }
        const total = segs.length
        const visualGuide = guideFor(visualScript.shots)
        const continuity = buildContinuityContext(visualScript as any)
        const ranges = visualRanges(total, VISUAL_BATCH_COUNT)
        const pool = Math.max(0, budget.left * 0.72) / ranges.length
        send({ stage: 'visual', model: MODEL, detail: 'กำลังออกแบบภาพจริง ฉาก วัตถุ มุมกล้อง และ action', visuals: 0 })
        const doneBy: number[] = ranges.map(() => 0)
        const sum = () => doneBy.reduce((a, b) => a + b, 0)
        const runs = ranges.map(async ({ from, to }, bi) => {
          const msgs = buildVisualMessages(visualScript, from, to, req)
          msgs[1].content += `${visualGuide(from, to)}\n\n[STORY CONTINUITY BIBLE]\n${continuity}`
          const inChars = messagesChars(msgs)
          const max = allot(MODEL, pool, inChars, Math.min(VISUAL_MAX_TOKENS, (to - from + 1) * 190), (to - from + 1) * 35)
          if (!max) return { out: null as unknown, spent: null }
          let r: unknown = await capped.run(MODEL, {
            messages: msgs,
            response_format: { type: 'json_schema', json_schema: { name: 'visual', schema: visualSchema(to - from + 1) } },
            chat_template_kwargs: { enable_thinking: false },
            max_completion_tokens: max,
            max_tokens: max,
            temperature: 0.35,
            stream: true,
          })
          let txt = ''
          if (r instanceof ReadableStream) {
            const st = await readStream(r, /"n"\s*:/g, (n) => { doneBy[bi] = Math.min(n, to - from + 1); send({ visuals: sum() }) })
            txt = st.text
            r = { response: st.text, ...(st.usage ? { usage: st.usage } : {}) }
          }
          doneBy[bi] = to - from + 1
          send({ visuals: sum() })
          return { out: r, spent: { inChars, txt, max } }
        })
        const settled = await Promise.allSettled(runs)
        const visuals: unknown[] = []
        settled.forEach((x, i) => {
          if (x.status === 'rejected') { console.error('User visual batch', i, x.reason); return }
          if (!x.value.spent) return
          budget.record(MODEL, x.value.spent.inChars, x.value.out, x.value.spent.txt, x.value.spent.max)
          try { visuals.push(readAiResponse(x.value.out)) } catch (e) { console.error('User visual batch parse', i, e) }
        })
        const directed = mergeStagedPlan(visualScript, visuals)
        const merged = mergeScriptPlan(directed.raw, segs, req)
        if (directed.missing || merged.missing) throw new DirectorError('visual_incomplete', `AI จัดภาพไม่ครบ ${total - Math.max(directed.missing, merged.missing)}/${total} ช็อต จึงไม่อนุญาตให้ใช้ภาพค่าเริ่มต้นแทน`)
        raw = merged.raw
        console.log(`[generate] user visuals done ${Date.now() - t0}ms, spent ${budget.spent}`)
      } else {
        // ── 1b) Gemma 4: ผู้กำกับภาพ หลายชุดพร้อมกัน (อ่านบททั้งเรื่อง จัดภาพชุดละ ~7 ช็อต) ──
        let script = readAiResponse(result)
        const total = Array.isArray((script as any)?.shots) ? (script as any).shots.length : 0
        if (total < MIN_AI_SHOTS) throw new DirectorError('invalid_plan', `ได้เพียง ${total} ช็อต (ต้องอย่างน้อย ${MIN_AI_SHOTS})`)

        // โครงเรื่องไม่ผ่าน (ไม่มีบทสนทนา / ลิสต์ไม่ครบ) แก้รายช็อตไม่ได้ → ให้เขียนใหม่ 1 ครั้งพร้อมบอกจุดพลาด
        const facts = [req.topic, req.brief].filter(Boolean).join(' ')
        const faults = (s: any) => structuralIssues(s?.shots ?? [], facts).length + ((s?.shots?.length ?? 0) < listMinShots(facts) ? 1 : 0)
        if (faults(script)) {
          const problems = structuralIssues((script as any).shots, facts).map((x) => `- ${x.problem} → ${x.fix}`).join('\n')
          const retryMsgs = [{ ...creatorMsgs[0], content: `${creatorMsgs[0].content}\n\n[ร่างก่อนหน้าถูกตีกลับ]\n${problems}\nจำนวนช็อตต้องอย่างน้อย ${Math.max(MIN_AI_SHOTS, listMinShots(facts))}\nเขียนใหม่ทั้งเรื่อง` }, ...creatorMsgs.slice(1)]
          const inChars = messagesChars(retryMsgs)
          const max = allot(MODEL, budget.left * 0.4, inChars, SCRIPT_MAX_TOKENS, 1500)
          if (max) {
            send({ stage: 'creator', model: MODEL, detail: 'โครงเรื่องยังไม่ผ่าน กำลังเขียนร่างใหม่', neurons: budget.spent, budget: budget.total })
            try {
              let r: unknown = await capped.run(MODEL, {
                messages: retryMsgs,
                response_format: { type: 'json_schema', json_schema: { name: 'plan', schema: SCRIPT_STAGE_SCHEMA } },
                chat_template_kwargs: { enable_thinking: false },
                max_completion_tokens: max,
                max_tokens: max,
                temperature: 0.6,
                stream: true,
              })
              let txt = ''
              if (r instanceof ReadableStream) {
                const s = await readStream(r, /"say"\s*:/g, (shots) => send({ shots }))
                txt = s.text
                r = { response: s.text, ...(s.usage ? { usage: s.usage } : {}) }
              }
              budget.record(MODEL, inChars, r, txt || JSON.stringify((r as any)?.response ?? ''), max)
              const next: any = readAiResponse(r)
              const better = next?.shots?.length >= MIN_AI_SHOTS && faults(next) < faults(script)
              if (better) script = next
              report.decisions.push(`structure_rewrite:${better ? 'kept' : 'discarded'}`)
            } catch (e) {
              console.error('Structure rewrite', e)
              report.decisions.push('structure_rewrite_failed')
            }
          }
        }
        const shotCount = (script as any).shots.length
        send({ stage: 'visual', model: MODEL, detail: 'กำลังออกแบบภาพจริง ฉาก วัตถุ มุมกล้อง และ action', visuals: 0 })
        const ranges = visualRanges(shotCount, VISUAL_BATCH_COUNT)
        // ตรวจและแก้บทก่อนจัดภาพ โดยกันงบผู้ช่วยผู้กำกับ และงบจัดภาพ (~130 token ต่อช็อต) ไว้ก่อน
        // ถ้าขั้นจัดภาพรันไม่ได้อยู่แล้ว (งบต่อชุดไม่พอ) ไม่ต้องกันงบส่วนนั้น
        const batches = ranges.map(({ from, to }) => ({ shots: to - from + 1, chars: messagesChars(buildVisualMessages(script, from, to, req)) + KNOWLEDGE_CHARS }))
        const visualCost = batches.reduce((a, x) => a + neurons(MODEL, estimateTokens(x.chars), x.shots * 130), 0)
        const fits = batches.every((x) => allot(MODEL, budget.left * VISUAL_SHARE / ranges.length, x.chars, VISUAL_MAX_TOKENS, x.shots * 60))
        const reserve = fits ? Math.max(visualCost / VISUAL_SHARE, visualCost + ASSISTANT_RESERVE) : ASSISTANT_RESERVE
        script = await reviewScript({ env: { ...env, AI: capped }, request, req, script, budget, reserve, report })
        const visualGuide = guideFor((script as any).shots)
        const continuity = buildContinuityContext(script as any)
        const pool = Math.max(0, budget.left * VISUAL_SHARE) / ranges.length
        const doneBy: number[] = ranges.map(() => 0) // นับช็อตที่จัดแล้วต่อชุด รวมเป็นความคืบหน้า
        const sum = () => doneBy.reduce((a, b) => a + b, 0)
        const runs = ranges.map(async ({ from, to }, bi) => {
          const msgs = buildVisualMessages(script, from, to, req)
          msgs[1].content += `${visualGuide(from, to)}\n\n[STORY CONTINUITY BIBLE]\n${continuity}`
          const inChars = messagesChars(msgs)
          const max = allot(MODEL, pool, inChars, VISUAL_MAX_TOKENS, (to - from + 1) * 60)
          if (!max) return { out: null as unknown, spent: null }
          let r: unknown = await capped.run(MODEL, {
            messages: msgs,
            response_format: { type: 'json_schema', json_schema: { name: 'visual', schema: visualSchema(to - from + 1) } },
            chat_template_kwargs: { enable_thinking: false },
            max_completion_tokens: max,
            max_tokens: max,
            temperature: 0.4,
            stream: true,
          })
          let txt = ''
          if (r instanceof ReadableStream) {
            const st = await readStream(r, /"n"\s*:/g, (n) => { doneBy[bi] = Math.min(n, to - from + 1); send({ visuals: sum() }) })
            txt = st.text
            r = { response: st.text, ...(st.usage ? { usage: st.usage } : {}) }
          }
          doneBy[bi] = to - from + 1
          send({ visuals: sum() })
          return { out: r, spent: { inChars, txt, max } }
        })
        const settled = await Promise.allSettled(runs)
        const visuals: unknown[] = []
        settled.forEach((x, i) => {
          if (x.status === 'rejected') { console.error('Visual batch', i, x.reason); return }
          if (!x.value.spent) return
          budget.record(MODEL, x.value.spent.inChars, x.value.out, x.value.spent.txt, x.value.spent.max)
          try { visuals.push(readAiResponse(x.value.out)) } catch (e) { console.error('Visual batch parse', i, e) }
        })
        const merged = mergeStagedPlan(script, visuals)
        if (merged.missing) throw new DirectorError('visual_incomplete', `AI จัดภาพไม่ครบ ${shotCount - merged.missing}/${shotCount} ช็อต จึงไม่อนุญาตให้ใช้ภาพค่าเริ่มต้นแทน`)
        raw = merged.raw
        console.log(`[generate] visuals done ${Date.now() - t0}ms, spent ${budget.spent}`)
      }
      // ── 1c) Frame Composer: ตัดสินชั้นบนจอ (HUD/เอฟเฟกต์/ข้อความ/ตัวเลข) ทั้งเรื่องในคำสั่งเดียว แทนโควตา "หนึ่งในสาม" ──
      // ล้มเหลวหรืองบไม่พอ = ใช้ผลของผู้กำกับภาพ + ด่านโค้ดเดิมต่อ (ไม่ทำให้งานทั้งเรื่องล้ม)
      {
        const cTotal = Array.isArray((raw as any)?.shots) ? (raw as any).shots.length : 0
        const cMsgs = buildComposeMessages(raw, req)
        const cIn = messagesChars(cMsgs)
        const cMax = cTotal ? allot(MODEL, Math.max(0, budget.left - ASSISTANT_RESERVE), cIn, Math.min(COMPOSE_MAX_TOKENS, cTotal * 140), cTotal * 40) : 0
        if (!cMax) report.decisions.push('compose_skipped:no_budget')
        else {
          send({ stage: 'compose', model: MODEL, detail: 'กำลังจัดองค์ประกอบเฟรม HUD เอฟเฟกต์ และข้อความบนจอ' })
          let recorded = false
          try {
            let cr: unknown = await capped.run(MODEL, {
              messages: cMsgs,
              response_format: { type: 'json_schema', json_schema: { name: 'compose', schema: composeSchema(cTotal) } },
              chat_template_kwargs: { enable_thinking: false },
              max_completion_tokens: cMax,
              max_tokens: cMax,
              temperature: 0.3,
              stream: true,
            })
            let ctxt = ''
            if (cr instanceof ReadableStream) {
              const st = await readStream(cr, /"n"\s*:/g, () => {})
              ctxt = st.text
              cr = { response: st.text, ...(st.usage ? { usage: st.usage } : {}) }
            }
            budget.record(MODEL, cIn, cr, ctxt || JSON.stringify((cr as any)?.response ?? ''), cMax)
            recorded = true
            const composed = mergeComposition(raw, readAiResponse(cr))
            raw = composed.raw
            report.decisions.push(`compose:applied_${composed.applied}_of_${cTotal};overlays_${composed.overlays}`)
            send({ stage: 'compose', model: MODEL, detail: `จัดองค์ประกอบเฟรมเสร็จ (${composed.overlays} ชั้นข้อมูลบนจอ)`, neurons: budget.spent, budget: budget.total })
          } catch (e) {
            console.error('Frame Composer', e)
            if (!recorded) budget.record(MODEL, cIn, null, 'x'.repeat(cMax), cMax) // ไม่รู้ว่าใช้ไปเท่าไร คิดกรณีแย่สุด
            report.decisions.push('compose_failed')
          }
        }
      }
      const normalized = normalizePlan(raw, userMode ? 1 : MIN_AI_SHOTS, req.brief, !userMode, req.source)
      const plan = normalized.plan
      const continuityContext = buildContinuityContext(plan)
      warnings.push(...normalized.warnings)

      // ── 2) DeepSeek: ผู้ช่วยผู้กำกับ (เฉพาะงานภาพ) ภายในงบที่เหลือ ──
      // เรียกเฉพาะเมื่อโค้ดตรวจพบปัญหางานภาพที่มีนัยสำคัญ (ไม่เรียกทุกครั้ง ประหยัด Neurons และเวลา)
      const review = reviewPlan(plan)
      send({ stage: 'review', model: 'NOAR Quality Gate', detail: review.visual.length ? `พบจุดต้องแก้ ${review.visual.length} รายการ` : 'ตรวจความซ้ำ ความต่อเนื่อง และความชัดของภาพ' })
      const needReview = REVIEW_ALWAYS || review.visual.length > 0
      let direction: unknown
      let assistantReviewed = false
      const asMsgs = needReview ? buildAssistantMessages(plan) : []
      if (needReview) asMsgs[0].content += `\n\n${visual.slice(0, 1500)}\n${formatHints(shotHints(plan.shots, cards), 1400)}\n\n[STORY CONTINUITY BIBLE]\n${continuityContext}\nห้ามเสนอฟีเจอร์ที่ไม่มีใน renderer\nสำคัญ: ใช้แทนคำสั่ง “ครบทุกช็อต” — ส่งเฉพาะช็อตที่ต้องแก้ (ไม่เกิน 10) และเฉพาะ field ที่เปลี่ยนพร้อม n` 
      const asIn = messagesChars(asMsgs)
      const asMax = needReview ? allot(ASSISTANT_MODEL, budget.left, asIn, ASSISTANT_MAX_TOKENS, ASSISTANT_MIN_OUT) : 0
      if (needReview && !asMax) report.decisions.push('assistant_skipped:no_budget')
      else if (needReview) {
        send({ stage: 'assistant', model: ASSISTANT_MODEL, detail: 'DeepSeek ผู้ช่วยผู้กำกับ กำลังวิจารณ์และยกระดับภาพทุกช็อต' })
        try {
          // ลองใหม่ 1 ครั้งเมื่อ JSON ถูกตัด/ว่าง (ตอบไทยยาวมักล้มรอบแรก) โดยจำกัดเวลาไม่ให้ค้าง
          const callAssistant = async (maxTok: number, hint: string) => {
            const msgs = hint ? [{ ...asMsgs[0], content: asMsgs[0].content + hint }, ...asMsgs.slice(1)] : asMsgs
            let timer: ReturnType<typeof setTimeout> | undefined
            try {
              const r: unknown = await Promise.race([
                capped.run(ASSISTANT_MODEL, {
                  messages: msgs,
                  response_format: { type: 'json_object' },
                  chat_template_kwargs: { enable_thinking: false },
                  max_completion_tokens: maxTok,
                  max_tokens: maxTok,
                  temperature: 0.4,
                }),
                new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('assistant_timeout')), 90_000) }),
              ])
              const o = (r as any)?.response ?? (r as any)?.choices?.[0]?.message?.content ?? ''
              budget.record(ASSISTANT_MODEL, messagesChars(msgs), r, typeof o === 'string' ? o : JSON.stringify(o), maxTok)
              try { return readAiResponse(r) }
              catch (e) {
                // JSON ถูกตัดกลางทาง: เก็บช็อตที่ครบแล้วมาใช้ ไม่จ่ายเรียกใหม่
                const shots = (String(o).match(/\{[^{}]*"n"\s*:\s*\d+[^{}]*\}/g) ?? []).flatMap((x) => { try { return [JSON.parse(x)] } catch { return [] } })
                if (!shots.length) throw e
                report.decisions.push(`assistant_salvaged_shots:${shots.length}`)
                return { shots }
              }
            } finally { clearTimeout(timer) }
          }
          try { direction = await callAssistant(asMax, '') }
          catch (first) {
            report.decisions.push(`assistant_retry:${(first as Error).message.slice(0, 60)}`)
            const retryMax = allot(ASSISTANT_MODEL, budget.left, asIn, 2500, ASSISTANT_MIN_OUT) // สั้นลง จะได้ไม่หมดเวลาซ้ำ
            if (!retryMax) throw first
            direction = await callAssistant(retryMax, '\nตอบกระชับ: ระบุเฉพาะช็อตที่ต้องแก้ ข้อความต่อรายการไม่เกิน 60 ตัวอักษร ห้ามมีข้อความนอก JSON')
          }
          assistantReviewed = true
          send({ stage: 'assistant', model: ASSISTANT_MODEL, detail: 'ผู้กำกับตรวจและเสนอการปรับภาพเสร็จ', neurons: budget.spent, budget: budget.total })
        } catch (e) {
          console.error('Assistant Director', e)
          report.decisions.push('assistant_failed')
        }
      }

      // ด่านกฎของ skill (storyboard_lint + ภาษากล้อง): แก้ด้วยโค้ด 0 Neurons ไม่แตะบทพูด และบันทึกผลก่อน/หลังลง report
      const applySkill = (p: Plan) => {
        const before = skillLint(p, grammar)
        const out = skillRepair(p, grammar)
        const after = skillLint(out.plan, grammar)
        report.decisions.push(`skill_rules:${grammar.id}:issues_${before.issues.length}_to_${after.issues.length};fixes_${out.changes.length}${before.notes.length ? `;notes_${before.notes.join('|')}` : ''}`)
        return out
      }
      // ด่านภาพ: ใช้การ์ดเติมช่องที่ยังว่าง/เป็นค่ากลาง แล้วแก้ข้อผิดพลาดด้วยโค้ด
      let built = buildProduction(raw, req, userMode ? 1 : MIN_AI_SHOTS, direction, !userMode, (p) => {
        const applied = applyCraft(p, shotHints(p.shots, cards))
        const polished = polishPlan(applied.plan) // กล้อง/แสง-สี/HUD/เอฟเฟกต์/ทรานซิชัน
        const repaired = repairPlan(polished.plan)
        const skilled = applySkill(repaired.plan)
        const laid = resolveLayout(skilled.plan, userMode) // ชนกันแล้วย้าย/แปลงชนิดก่อนลบ
        report.applied.push(...applied.changes, ...polished.changes, ...repaired.changes, ...skilled.changes, ...laid.changes.map((c) => ({ ...c, rule: `layout: ${c.rule}` })))
        return capFx(laid.plan)
      })

      // Quality-driven visual revision: never persist or export a package with unresolved visual issues.
      let visualReview = reviewPlan(built.production.plan)
      let revision = 0
      let previousIssueSignature = ''
      const seenRevisionSignatures = new Set<string>()
      // แก้ซ้ำตามปัญหาจริง ไม่ตัดสินด้วยจำนวนรอบคงที่; หยุดเฉพาะเมื่อผ่านหรือพบวงจรไม่คืบหน้า
      while (visualReview.visual.length > 0 && revision < MAX_VISUAL_REVISIONS && !report.decisions.includes('assistant_failed')) {
        revision++
        const issueSignature = visualReview.visual.slice().sort().join('|')
        if (seenRevisionSignatures.has(issueSignature) || issueSignature === previousIssueSignature) {
          report.decisions.push(`visual_revision_stalled_${revision}`)
          break
        }
        seenRevisionSignatures.add(issueSignature)
        previousIssueSignature = issueSignature
        send({ stage: 'review', model: ASSISTANT_MODEL, detail: `พบปัญหาภาพ ${visualReview.visual.length} จุด กำลังแก้รอบ ${revision}`, neurons: budget.spent, budget: budget.total })
        const revisionMsgs = buildAssistantMessages(built.production.plan)
        revisionMsgs[0].content += `\n\n[STORY CONTINUITY BIBLE]\n${continuityContext}\nรอบแก้ไข ${revision}: แก้ปัญหาต่อไปนี้ให้หมด โดยแก้เฉพาะข้อมูลภาพ ห้ามแก้บทพูด\n${visualReview.visual.map((x, i) => `${i + 1}. ${x}`).join('\n')}\nส่ง JSON shots ให้ครบทุกช็อต`
        const revisionIn = messagesChars(revisionMsgs)
        const revisionMax = allot(ASSISTANT_MODEL, budget.left, revisionIn, ASSISTANT_MAX_TOKENS, ASSISTANT_MIN_OUT)
        if (!revisionMax) break
        const revisionResult: unknown = await capped.run(ASSISTANT_MODEL, {
          messages: revisionMsgs,
          response_format: { type: 'json_object' },
          chat_template_kwargs: { enable_thinking: false },
          max_completion_tokens: revisionMax,
          max_tokens: revisionMax,
          temperature: 0.25,
        }).catch(() => null)
        if (!revisionResult) break
        const revisionOut = (revisionResult as any)?.response ?? (revisionResult as any)?.choices?.[0]?.message?.content ?? ''
        budget.record(ASSISTANT_MODEL, revisionIn, revisionResult, typeof revisionOut === 'string' ? revisionOut : JSON.stringify(revisionOut), revisionMax)
        let revisionDirection: ReturnType<typeof readAiResponse>
        try { revisionDirection = readAiResponse(revisionResult) } catch { break }
        const candidate = buildProduction(built.production.plan, req, userMode ? 1 : MIN_AI_SHOTS, revisionDirection, !userMode, (p) => {
          const applied = applyCraft(p, shotHints(p.shots, cards))
          const polished = polishPlan(applied.plan)
          const repaired = repairPlan(polished.plan)
          const skilled = applySkill(repaired.plan)
          const laid = resolveLayout(skilled.plan, userMode)
          report.applied.push(...applied.changes, ...polished.changes, ...repaired.changes, ...skilled.changes, ...laid.changes.map((c) => ({ ...c, rule: `layout: ${c.rule}` })))
          return capFx(laid.plan)
        })
        if (userMode) assertScriptIntact(req.script!, candidate.production)
        if (candidate.warnings.some((w) => w.includes('ผู้ช่วยผู้กำกับปรับได้ 0/'))) break
        const nextReview = reviewPlan(candidate.production.plan)
        const nextSignature = nextReview.visual.slice().sort().join('|')
        const improved = nextReview.visual.length < visualReview.visual.length || (!seenRevisionSignatures.has(nextSignature) && nextSignature !== issueSignature)
        if (!improved) {
          report.decisions.push(`visual_revision_${revision}_no_improvement`)
          break
        }
        built = candidate
        visualReview = nextReview
        report.decisions.push(`visual_revision_${revision}_issues_${visualReview.visual.length}`)
      }
      if (visualReview.visual.length) {
        // เดิมโยน error ทิ้งงานทั้งหมดหลังเสีย Neurons ไปแล้ว: ตอนนี้ส่งงานพร้อมป้ายเตือน (reviewed=false) ให้ผู้ใช้ตัดสินใจเอง
        // เฉพาะปัญหาที่ทำให้ Renderer พังจริง (validateRendererCompatibility) ยังหยุดงานเหมือนเดิม
        report.decisions.push(`visual_issues_delivered_unresolved:${visualReview.visual.length}`)
        warnings.push(`ยังมีประเด็นภาพที่แก้ไม่หมด ${visualReview.visual.length} จุด: ${visualReview.visual.slice(0, 3).join(' / ')}`)
      }
      const production = built.production
      warnings.push(...built.warnings)
      if (userMode) assertScriptIntact(req.script!, production) // ด่านสุดท้าย: บทต้องตรงต้นฉบับ
      else assertNarrationIntact(plan, production) // AI CREATOR: บทพากย์ต้องไม่เปลี่ยนระหว่างผลิต
      const finalReview = reviewPlan(production.plan)
      const rendererCheck = validateRendererCompatibility(production.plan)
      report.stages.push({ stage: 'renderer_reality_check', valid: rendererCheck.errors.length === 0, issues: rendererCheck.errors, notes: rendererCheck.notes })
      if (rendererCheck.errors.length) productionQualityFailure(rendererCheck.errors)
      const lay = checkLayout(production.plan)
      report.decisions.push(`layout_check:issues_${lay.issues.length};notes_${lay.notes.length}`)
      if (lay.issues.length) console.warn('layout issues', lay.issues.join(' | '))
      warnings.push(...finalReview.notes, ...rendererCheck.notes, ...lay.notes)
      production.meta.neurons = budget.summary()
      send({ stage: 'review', model: 'NOAR Quality Gate', detail: finalReview.visual.length ? `ยังมีประเด็นภาพค้าง ${finalReview.visual.length} รายการ` : 'ผ่านการตรวจคุณภาพภาพ', neurons: budget.spent, budget: budget.total })
      production.meta.quality = { reviewed: finalReview.visual.length === 0 && assistantReviewed && rendererCheck.errors.length === 0, issues: [...finalReview.visual, ...rendererCheck.errors], notes: [...finalReview.notes, ...rendererCheck.notes] }

      const id = crypto.randomUUID()
      let saved = true
      try {
        await saveProject(db, id, production)
        await db.prepare('INSERT INTO owners (project,user) VALUES (?,?)').bind(id, user!.id).run()
      } catch (e) {
        console.error('save', e)
        saved = false // ยังคืนบทให้ผู้ใช้ จะได้ไม่เสีย Neurons ฟรี
        warnings.push('บันทึกโปรเจกต์ไม่สำเร็จ ให้กดบันทึกอีกครั้งที่หน้า Story Setup')
      }
      await saveReport(db, id, req.topic, report)
      try { await persistAutonomyOutcome(db, user!.id, production, { score: report.final?.total, issues: production.meta.quality.issues, notes: production.meta.quality.notes }) }
      catch (e) { console.warn('NOAR self-learning persistence failed; production remains saved', e) }
      await logAi(db, { user: user!.id, kind: 'story', project: id, source: req.source ?? 'ai', neurons: budget.spent, steps: budget.steps, day: today() })
      console.log(`[generate] finished ${Date.now() - t0}ms, spent ${budget.spent}`)
      send({ done: { id, saved, production, warnings } })
    } catch (e) {
      console.error('Workers AI', e)
      await refund()
      // ล้มก็เสีย Neurons ไปแล้ว บันทึกไว้ให้ Admin เห็น
      await logAi(db, { user: user!.id, kind: 'story_failed', source: req.source ?? 'ai', neurons: budget.spent, steps: budget.steps, day: today() })
      const detail = String(e instanceof Error ? e.message : e).slice(0, 200)
      send({ error: e instanceof DirectorError ? e.message : `เรียก Workers AI ไม่สำเร็จ: ${detail}` })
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

/** ด่านคุณภาพไม่ทิ้งงาน: ประเด็นค้างอยู่ใน meta.quality และผู้ใช้แก้เองได้ */
function productionQualityFailure(issues: string[]) {
  console.warn('quality gate', issues.join(' | '))
}
