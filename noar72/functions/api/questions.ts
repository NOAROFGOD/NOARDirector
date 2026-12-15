import { SCRIPT_MODEL, QUESTION_MAX_TOKENS, buildQuestionMessages, normalizeQuestions, parseRequest } from '../../shared/director'
import { Budget, QUESTION_BUDGET, allot, messagesChars, capAi, readUsage } from '../../shared/budget'
import { today } from '../../server/auth'
import { guard, json, readJson } from '../../server/lib'
import { logAi } from '../../server/usage'

const QUESTIONS_PER_DAY = 40

// POST /api/questions — GPT-OSS-20B Master Director ถามเฉพาะข้อมูลที่จำเป็นก่อนเขียนบท ไม่หักโควตาคลิป
// AI ล้ม/งบไม่พอ/ครบเพดานวันนี้ → ใช้คำถามสำรอง (ไม่เสีย Neurons) หน้าเว็บทำงานต่อได้เสมอ
export const onRequestPost = guard(async ({ request, env, user }, db) => {
  const req = parseRequest(await readJson(request, 4_000))
  // ไม่มีคำถามสำรองแบบตายตัวอีกแล้ว: AI ถามไม่ได้ = เริ่มเขียนบทเลย (ไม่ถามเพื่อให้ครบข้อ)
  const fallback = (reason: string) => json({ questions: [], fallback: true, reason })
  if (!env.AI) return fallback('not_configured')

  // เพดานรายวันต่อผู้ใช้ (เดิมไม่มี: เรียกซ้ำได้ไม่จำกัดและเผา Neurons ของบัญชี) ครบแล้วข้ามไปเขียนบทเลย
  if (user!.plan !== 'admin') {
    const row = await db.prepare('INSERT INTO quota (k,count) VALUES (?,1) ON CONFLICT(k) DO UPDATE SET count=count+1 WHERE count<? RETURNING count')
      .bind(`${today()}:q:u:${user!.id}`, QUESTIONS_PER_DAY).first()
    if (!row) return fallback('daily_limit')
  }

  const msgs = buildQuestionMessages(req)
  const inChars = messagesChars(msgs)
  const max = allot(SCRIPT_MODEL, QUESTION_BUDGET, inChars, QUESTION_MAX_TOKENS, 300)
  if (!max) return fallback('over_budget')

  await db.prepare('INSERT INTO usage (day,count) VALUES (?,1) ON CONFLICT(day) DO UPDATE SET count=count+1').bind(`${today()}:q`).run()

  const budget = new Budget(QUESTION_BUDGET)
  const capped = capAi(env.AI, QUESTION_BUDGET)
  try {
    const r = await capped.run(SCRIPT_MODEL, {
      messages: msgs,
      reasoning_effort: 'high', // GPT-OSS ใช้ reasoning ระดับสูงสำหรับการวางแผน
      max_completion_tokens: max,
      max_tokens: max,
      temperature: 0.6,
    })
    const out = (r as any)?.response ?? (r as any)?.choices?.[0]?.message?.content ?? ''
    budget.record(SCRIPT_MODEL, inChars, r, readUsage(r) ? (typeof out === 'string' ? out : JSON.stringify(out)) : 'x'.repeat(max * 2), max)
    await logAi(db, { user: user!.id, kind: 'questions', neurons: budget.spent, steps: budget.steps, day: today() })
    return json({ questions: normalizeQuestions(typeof out === 'string' ? out : JSON.stringify(out)), fallback: false, neurons: budget.summary() })
  } catch (e) {
    console.error('questions', e)
    return fallback('ai_failed')
  }
})
