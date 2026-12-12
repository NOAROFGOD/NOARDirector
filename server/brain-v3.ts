// ต่อ NOAR Brain V3 (shared/brain-v3) เข้ากับ /api/generate
// บังคับอ่านทุกครั้ง: โหลดคลังไม่ได้ = ไม่สร้างบท ส่วนขั้นตรวจ/แก้บทล้มได้โดยใช้บทเดิม
//   Think  = บันทึกประชุมของ GLM ที่ระบบเดิมทำอยู่แล้ว (ไม่เรียก AI เพิ่ม)
//   Create = บทที่ Gemma เขียนแล้ว (ไม่เรียก AI เพิ่ม)
//   Critique / QA = GLM, Revise = Gemma (ส่งกลับเฉพาะบทช็อตที่แก้) ภายในงบ Neurons เดิม
import { createBrain, formatBrainContext } from '../shared/brain-v3/retrieve.js'
import { extractJson, runBrainPipeline } from '../shared/brain-v3/pipeline.js'
import { slimReport } from '../shared/brain-v3/admin.js'
import { Budget, allot, messagesChars } from '../shared/budget'
import { ASSISTANT_MODEL, MIN_AI_SHOTS, MODEL, type DirectorRequest } from '../shared/director'
import type { Env } from './lib'

type DB = NonNullable<Env['DB']>
const CALL_TIMEOUT_MS = 30_000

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

const query = (req: DirectorRequest) => ({ prompt: [req.topic, req.brief].filter(Boolean).join(' '), genre: req.genre })

/** ความรู้ V3 สำหรับขั้นเขียนบท โยน error ถ้าโหลดไม่ได้หรือค้นไม่เจอ (ผู้เรียกต้องหยุด) */
export async function brainContext(env: Env, request: Request, req: DirectorRequest) {
  const found = await getBrain(env, request).retrieve({ ...query(req), stage: 'create' })
  if (!found.summary.total) throw new Error('Brain V3 retrieval ว่าง')
  return `\n\n${formatBrainContext(found, { maxChars: 2500 })}`
}

const shotsOf = (s: any): any[] => (Array.isArray(s?.shots) ? s.shots : [])
const scriptText = (s: any) => [s?.title, ...shotsOf(s).map((x, i) => `${i + 1}. ${x?.say ?? ''}`)].join('\n')

/** ใช้การแก้บทแบบรายช็อต: แก้ได้เฉพาะ say จำนวนและลำดับช็อตคงเดิม คืน null ถ้าใช้ไม่ได้ */
export function applySayPatch(script: any, patch: any) {
  const shots = shotsOf(script).map((x) => ({ ...x }))
  let changed = 0
  for (const p of shotsOf(patch)) {
    const i = Number(p?.n) - 1
    const say = typeof p?.say === 'string' ? p.say.trim() : ''
    if (!shots[i] || !say || say.length > 160 || say === shots[i].say) continue
    shots[i].say = say
    changed++
  }
  const unique = new Set(shots.map((x) => String(x.say).replace(/[\s|]/g, '')))
  return changed && unique.size === shots.length ? { ...script, shots } : null
}

/** Critique → Revise → QA บนบทของ AI CREATOR คืนบทเดิมเสมอถ้ามีปัญหาใดๆ */
export async function reviewScript(o: {
  env: Env; request: Request; db: DB; req: DirectorRequest; script: any; memo: string
  budget: Budget; reserve: number; id: string
}): Promise<any> {
  const { env, request, db, req, script, budget } = o
  const floor = budget.spent
  const spare = () => budget.total - o.reserve - budget.spent // ส่วนที่ใช้ได้โดยไม่กินงบจัดภาพ

  const ask = async (model: string, system: string, user: string, cap: number, minOut: number) => {
    const messages = [{ role: 'system', content: system }, { role: 'user', content: user }]
    const chars = messagesChars(messages)
    const max = allot(model, spare(), chars, cap, minOut)
    if (!max) throw new Error('neuron_budget')
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const r: any = await Promise.race([
        env.AI!.run(model, {
          messages, response_format: { type: 'json_object' }, chat_template_kwargs: { enable_thinking: false },
          max_completion_tokens: max, max_tokens: max, temperature: 0.3,
        }),
        new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('timeout')), CALL_TIMEOUT_MS) }),
      ])
      const out = r?.response ?? r?.choices?.[0]?.message?.content ?? ''
      const text = typeof out === 'string' ? out : JSON.stringify(out)
      budget.record(model, chars, r, text, max)
      return text
    } catch (e) {
      budget.record(model, chars, null, 'x'.repeat(max), max) // ไม่รู้ว่าใช้ไปเท่าไร คิดกรณีแย่สุด
      throw e
    } finally {
      clearTimeout(timer)
    }
  }

  try {
    const res = await runBrainPipeline({
      request: query(req),
      brain: getBrain(env, request),
      toText: scriptText,
      parseOutput: (t: string) => extractJson(t),
      validate: (s: any) => shotsOf(s).length >= MIN_AI_SHOTS && shotsOf(s).every((x) => typeof x?.say === 'string' && x.say),
      baseGenerate: async () => ({ output: script, text: scriptText(script) }),
      callModel: async ({ stage, system, user }: { stage: string; system: string; user: string }) => {
        if (stage === 'think') return o.memo
        if (stage === 'create') return JSON.stringify(script)
        if (stage === 'revise')
          return JSON.stringify(applySayPatch(script, extractJson(await ask(
            MODEL,
            'คุณคือผู้เขียนบทสารคดีสั้นภาษาไทย แก้เฉพาะช็อตที่มีปัญหา ห้ามเพิ่ม/ลด/สลับช็อต ห้ามเพิ่มข้อเท็จจริงหรือตัวเลขใหม่ บทช็อตละ 30-50 ตัวอักษร',
            `${user}\n\nตอบ JSON เท่านั้น เฉพาะช็อตที่แก้: {"shots":[{"n":1,"say":""}]}`,
            1200, 200,
          ))))
        return ask(ASSISTANT_MODEL, system, `${user}\nระบุปัญหาไม่เกิน 4 ข้อ สั้นๆ`, 900, 300)
      },
      options: {
        enabled: true, budgetMs: 75_000, stageTimeoutMs: CALL_TIMEOUT_MS + 2000,
        models: { think: ASSISTANT_MODEL, create: MODEL, critique: ASSISTANT_MODEL, revise: MODEL, qa: ASSISTANT_MODEL },
      },
    })
    const report = res.adminReport
    report.neurons = Math.round((budget.spent - floor) * 10) / 10
    await saveReport(db, o.id, slimReport(report, { id: o.id, prompt: req.topic }))
    return res.output ?? script
  } catch (e) {
    console.error('Brain V3 review', e)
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
async function saveReport(db: DB, id: string, r: any) {
  try { await reportStore(db).put({ ...r, id }) } catch (e) { console.error('Brain V3 report', e) }
}
