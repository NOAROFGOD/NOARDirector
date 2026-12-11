import { ASSISTANT_MODEL, QUESTION_MAX_TOKENS, QUESTION_SCHEMA, buildQuestionMessages, needsInterview, normalizeQuestions, parseRequest, readAiResponse } from '../../shared/director'
import { Budget, QUESTION_BUDGET, allot, messagesChars } from '../../shared/budget'
import { today } from '../../server/auth'
import { guard, json, readJson } from '../../server/lib'
import { logAi } from '../../server/usage'

// POST /api/questions — ขั้น "AI ถามรายละเอียดบท" ก่อนสร้าง (โหมด AI CREATOR)
// GLM ผู้ช่วยอ่านข้อมูลก่อน แล้วถามเฉพาะที่จำเป็นและยังขาด (0-4 ข้อ) งบ ≤ 60 Neurons (กันไว้จากงบเรื่อง 1,000) ไม่หักโควตาคลิป
// AI ล้ม/งบไม่พอ/ครบเพดานวันนี้ → ใช้คำถามสำรอง (ไม่เสีย Neurons) หน้าเว็บทำงานต่อได้เสมอ
export const onRequestPost = guard(async ({ request, env, user }, db) => {
  const req = parseRequest(await readJson(request, 4_000))
  // ไม่มีคำถามสำรองแบบตายตัวอีกแล้ว: AI ถามไม่ได้ = เริ่มเขียนบทเลย (ไม่ถามเพื่อให้ครบข้อ)
  const fallback = (reason: string) => json({ questions: [], fallback: true, reason })
  if (!needsInterview(req)) return json({ questions: [], fallback: false, reason: 'enough_info' }) // ข้อมูลพอ ไม่เสีย Neurons
  if (!env.AI) return fallback('not_configured')

  const msgs = buildQuestionMessages(req)
  const inChars = messagesChars(msgs)
  const max = allot(ASSISTANT_MODEL, QUESTION_BUDGET, inChars, QUESTION_MAX_TOKENS, 300)
  if (!max) return fallback('over_budget')

  // เพดานรวมทั้งระบบ (แยกจากเพดานการสร้างบท) กันกดถามรัวๆ
  const cap = Math.max(1, Number(env.DAILY_LIMIT) || 100) * 3
  if (!(await db.prepare('INSERT INTO usage (day,count) VALUES (?,1) ON CONFLICT(day) DO UPDATE SET count=count+1 WHERE count < ? RETURNING count').bind(`${today()}:q`, cap).first()))
    return fallback('daily_limit')

  const budget = new Budget(QUESTION_BUDGET)
  try {
    const r = await env.AI.run(ASSISTANT_MODEL, {
      messages: msgs,
      response_format: { type: 'json_schema', json_schema: { name: 'questions', schema: QUESTION_SCHEMA } },
      chat_template_kwargs: { enable_thinking: false },
      max_completion_tokens: max,
      max_tokens: max,
      temperature: 0.6,
    })
    const out = (r as any)?.response ?? (r as any)?.choices?.[0]?.message?.content ?? ''
    budget.record(ASSISTANT_MODEL, inChars, r, typeof out === 'string' ? out : JSON.stringify(out), max)
    await logAi(db, { user: user!.id, kind: 'questions', neurons: budget.spent, steps: budget.steps, day: today() })
    return json({ questions: normalizeQuestions(readAiResponse(r)), fallback: false, neurons: budget.summary() })
  } catch (e) {
    console.error('questions', e)
    return fallback('ai_failed')
  }
})
