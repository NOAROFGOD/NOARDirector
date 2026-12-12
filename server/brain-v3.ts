// ต่อ NOAR Brain เข้ากับ /api/generate
//   Think    = GLM อ่านการ์ดของขั้น think แล้วส่งบันทึกให้ Gemma (generate.ts)
//   Create   = Gemma เขียนบทโดยมีการ์ดของขั้น create
//   Critique = โค้ดตรวจ (quality.ts) + GLM ตรวจตามการ์ด
//   Revise   = Gemma แก้เฉพาะช็อตที่มีปัญหา
//   QA       = ตรวจซ้ำรายช็อต ทิ้งการแก้ที่ทำให้แย่ลง และให้ GLM ให้คะแนนซ้ำเมื่องบพอ
// ขั้นตรวจ/แก้ล้มได้โดยใช้บทเดิม ส่วนคลังโหลดไม่ได้ = ไม่สร้างบท
import { createBrain, formatBrainContext } from '../shared/brain-v3/retrieve.js'
import { slimReport } from '../shared/brain-v3/admin.js'
import { checkScript, type Issue } from '../shared/brain-v3/quality'
import { Budget, allot, messagesChars } from '../shared/budget'
import { ASSISTANT_MODEL, MODEL, readAiResponse, type DirectorRequest } from '../shared/director'
import type { Env } from './lib'

type DB = NonNullable<Env['DB']>
const CALL_TIMEOUT_MS = 30_000
export const CRITERIA = ['intent_fit', 'causality', 'originality', 'character_truth', 'visual_readability', 'thai_plausibility', 'prop_use', 'pacing', 'continuity']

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

/** Critique → Revise → QA บนบทของ AI CREATOR คืนบทเดิมเสมอถ้ามีปัญหาใดๆ */
export async function reviewScript(o: {
  env: Env; request: Request; req: DirectorRequest; script: any
  budget: Budget; reserve: number; report: BrainReport
}): Promise<any> {
  const { env, request, req, script, budget, report } = o
  const spare = () => budget.total - o.reserve - budget.spent // ส่วนที่ใช้ได้โดยไม่กินงบจัดภาพ
  const facts = [req.topic, req.brief].filter(Boolean).join(' ')

  const ask = async (model: string, system: string, user: string, cap: number, minOut: number): Promise<any> => {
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
  const scoreOf = (c: any) => {
    const v = CRITERIA.map((k) => Number(c?.scores?.[k])).filter(Number.isFinite)
    return v.length ? +(v.reduce((a, x) => a + Math.max(0, Math.min(5, x)), 0) / v.length).toFixed(2) : undefined
  }
  const lines = (s: any) => shotsOf(s).map((x, i) => `${i + 1}. ${x?.say ?? ''}`).join('\n')

  try {
    const hard = checkScript(shotsOf(script), facts)
    let guide = ''
    let critique: any
    try {
      guide = await knowledge(env, request, req, 'critique', ASSISTANT_MODEL, 1600, report)
      critique = await ask(
        ASSISTANT_MODEL, 'คุณคือผู้ตรวจบท ให้คะแนน 0-5 อย่างเข้มงวด ตรวจว่าบทนำการ์ดความรู้ไปใช้จริงไหม ตอบ JSON เท่านั้น',
        `${guide}\n\nหัวข้อ: ${facts}\nบท:\n${lines(script)}\n\nเกณฑ์: ${CRITERIA.join(', ')}\nตอบ: {"scores":{},"issues":[{"n":1,"problem":"","fix":""}]} ปัญหาไม่เกิน 6 ข้อ ระบุเลขช็อต`,
        900, 300,
      )
    } catch (e) {
      report.decisions.push(`critique_failed ${(e as Error).message}`)
    }
    const soft: Issue[] = (Array.isArray(critique?.issues) ? critique.issues : [])
      .filter((x: any) => Number(x?.n) >= 1 && Number(x.n) <= shotsOf(script).length)
      .slice(0, 6).map((x: any) => ({ n: Number(x.n), code: 'critic', problem: String(x.problem ?? '').slice(0, 120), fix: String(x.fix ?? '').slice(0, 120) }))
    const issues = [...hard.slice(0, 8), ...soft]
    const total = scoreOf(critique)
    report.stages.push({ stage: 'critique', total, scores: critique?.scores, issues: issues.map((x) => ({ criterion: `ช็อต ${x.n} ${x.code}`, problem: x.problem, fix: x.fix })) })
    if (!issues.length) { report.final = { label: 'draft', total }; return script }

    const targets = new Set(issues.map((x) => x.n))
    const say = shotsOf(script)
    const patch = await ask(
      MODEL,
      'คุณคือผู้เขียนบทสั้นภาษาไทย แก้เฉพาะช็อตที่ระบุ ห้ามเพิ่ม/ลด/สลับช็อต ห้ามเพิ่มข้อเท็จจริงหรือตัวเลขใหม่ บทช็อตละ 30-50 ตัวอักษร ต้องต่อเนื่องกับช็อตข้างเคียง ตอบ JSON เท่านั้น',
      `${guide}\n\nหัวข้อ: ${facts}\nบทเต็ม:\n${lines(script)}\n\nช็อตที่ต้องแก้:\n${issues.map((x) => `ช็อต ${x.n} "${say[x.n - 1].say}": ${x.problem} → ${x.fix}`).join('\n')}\n\nตอบ: {"shots":[{"n":1,"say":""}]}`,
      1200, 200,
    )
    const fixed = applySayPatch(script, patch, targets, facts)
    report.stages.push({ stage: 'revise', valid: fixed.changed.length > 0 })
    if (fixed.rejected.length) report.decisions.push(`qa_rejected_shots ${fixed.rejected.join(',')}`)
    if (!fixed.changed.length) { report.final = { label: 'draft', total }; return script }

    const left = checkScript(shotsOf(fixed.script), facts)
    let after: number | undefined
    if (total !== undefined) {
      try {
        after = scoreOf(await ask(ASSISTANT_MODEL, 'คุณคือผู้ตรวจบท ให้คะแนน 0-5 อย่างเข้มงวด ตอบ JSON เท่านั้น',
          `${guide}\n\nหัวข้อ: ${facts}\nบท:\n${lines(fixed.script)}\n\nเกณฑ์: ${CRITERIA.join(', ')}\nตอบ: {"scores":{}}`, 400, 150))
      } catch (e) {
        report.decisions.push(`qa_score_failed ${(e as Error).message}`)
      }
    }
    // คะแนนตก = ทิ้ง / ไม่มีคะแนน = รับเฉพาะเมื่อปัญหาที่โค้ดวัดได้ลดลง
    const better = after !== undefined && total !== undefined ? (left.length < hard.length ? after >= total : after > total) : left.length < hard.length
    report.stages.push({ stage: 'qa', total: after, qa: [{ id: 'code_checks', pass: left.length <= hard.length, detail: `${hard.length} → ${left.length}` }] })
    report.decisions.push(`${better ? 'revision_kept' : 'revision_discarded'} ช็อต ${fixed.changed.join(',')}`)
    report.final = { label: better ? 'revised' : 'draft', total: better ? after ?? total : total }
    return better ? fixed.script : script
  } catch (e) {
    console.error('Brain review', e)
    report.error = (e as Error).message
    report.final = { label: 'draft' }
    return script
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
