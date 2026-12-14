import {
  ART_MODEL, SCRIPT_MODEL, DirectorError, PEOPLE, assertNarrationIntact, assertScriptIntact, buildProduction, mergeScriptPlan,
  mergeStagedPlan, parseRequest, readSeconds, splitScript,
} from '../../shared/director'
import { VECTOR_MAX_TOKENS, buildVectorMessages, parseVectorPlan, applyDraft } from '../../shared/vector-scenes'
import { buildOutputG, validateOutputG, checkVector, fallbackVector, topicCoverage } from '../../shared/pipeline'
import { pickGrammar } from '../../shared/skill/direction'
import { directVector, vectorGrammarGuide } from '../../shared/vector-direct'
import { parseArt, parseScript, scriptMessages } from '../../shared/directors'
import { BOOST_STORY_BUDGET, Budget, GENERATE_BUDGET, allot, capAi, messagesChars, GLM_CAP } from '../../shared/budget'
import { consume, readBoost, today } from '../../server/auth'
import { HttpError, guard, readJson, saveProject } from '../../server/lib'
import { logAi } from '../../server/usage'

// POST /api/generate — GLM-5.3 คิดบท → DeepSeek ทำภาพ (+วาด SVG) → ประกอบเรื่อง
//   USER SCRIPT: บทเป็นของผู้ใช้ จึงเรียกแค่ DeepSeek
const ART_RESERVE = 280 // Neurons ที่กันไว้ให้ขั้นภาพ ก่อนให้ GLM-5.3 เขียนบท
const SCRIPT_MAX_TOKENS = 4500 // รวม token ที่ GLM-5.3 ใช้คิด
const MIN_SCRIPT_SHOTS = 8 // บทที่สั้นกว่าเป้ายังสร้างต่อได้ พร้อมคำเตือน

export const onRequestPost = guard(async ({ request, env, user, waitUntil }, db) => {
  const req = parseRequest(await readJson(request, 16_000))
  if (!env.AI) throw new HttpError(503, 'not_configured', 'ยังไม่ได้ผูก Workers AI (binding ชื่อ AI)')
  const userMode = req.source === 'user'
  const segs = userMode ? splitScript(req.script!) : []
  const budget = new Budget((await readBoost(db, user!)) ? BOOST_STORY_BUDGET : GENERATE_BUDGET)
  const capped = capAi(env.AI, budget.total) // เพดานแข็ง: ทุกการเรียกโมเดลของเรื่องนี้ผ่านตัวนี้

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
      let directorDirection: ReturnType<typeof parseScript>['direction']
      let assets: { id: string; draw: string }[] | undefined
      let soundDesign: ReturnType<typeof parseScript>['soundDesign']
      let characters: ReturnType<typeof parseScript>['characters'] = []
      let script: ReturnType<typeof parseScript>['shots']
      if (userMode) {
        script = segs.map((s) => ({ n: s.n, scene: s.sceneHint ?? '', say: s.say, who: s.who }))
        characters = [...new Set(segs.map((s) => s.who).filter((x): x is string => !!x))].map((name) => ({ name, role: '' }))
      } else {
        send({ stage: 'creator', model: SCRIPT_MODEL, detail: 'GLM-5.3 กำลังคิดบท' })
        const text = await ask(SCRIPT_MODEL, scriptMessages(req, ''), SCRIPT_MAX_TOKENS, 700, Math.min(GLM_CAP, budget.left - ART_RESERVE), 0.8, /^S\|/gm, (shots) => send({ shots }))
        const draft = parseScript(text)
        if (draft.shots.length < MIN_SCRIPT_SHOTS) throw new DirectorError('invalid_plan', `GLM-5.3 เขียนได้ ${draft.shots.length} ช็อต (ต้องอย่างน้อย ${MIN_SCRIPT_SHOTS}) อาจเพราะงบหมดกลางบท`)
        if (draft.shots.length < 14) warnings.push(`บทได้ ${draft.shots.length} ช็อต สั้นกว่าปกติ`)
        script = draft.shots; characters = draft.characters; assets = draft.assets; title = draft.title || req.topic; caption = draft.caption; directorDirection = draft.direction; soundDesign = draft.soundDesign
        send({ stage: 'creator', model: SCRIPT_MODEL, detail: 'เขียนบทเสร็จ', neurons: budget.spent, budget: budget.total })
      }

      const outputG = buildOutputG({ title, genre: req.genre, brief: req.brief, mode: directorDirection?.mode ?? (req.genre === 'history' || req.genre === 'whatif' || req.genre === 'legend' ? 'STORY' : 'MIX'), targetAudience: directorDirection?.targetAudience, emotionalDirection: directorDirection?.emotionalDirection, visualStyle: directorDirection?.visualStyle, stylePreset: directorDirection?.stylePreset, colorPalette: directorDirection?.colorPalette, lightingDirection: directorDirection?.lightingDirection, cameraLanguage: directorDirection?.cameraLanguage, narrativeStructure: directorDirection?.narrativeStructure, pacingStrategy: directorDirection?.pacingStrategy, endingType: directorDirection?.endingType, soundDesign: soundDesign }, characters, script)
      if (assets) outputG.assets = assets
      const check = validateOutputG(outputG, script)
      if (check.status === 'BLOCKED') throw new DirectorError('invalid_plan', `OUTPUT G ไม่ผ่าน: ${check.errors.join(', ')}`)
      warnings.push(...check.warnings)

      // ── 2) DeepSeek ทำภาพและวาด SVG ──
      const grammar = pickGrammar(`${req.topic} ${req.brief ?? ''} ${script.slice(0, 8).map((x) => x.say).join(' ')}`, req.genre)
      if (!userMode) warnings.push(...topicCoverage(req.topic, script.map((x) => x.say)))
      send({ stage: 'visual', model: ART_MODEL, detail: 'DeepSeek กำลังจัดภาพและวาดของประกอบ', visuals: 0 })
      let vector: ReturnType<typeof parseVectorPlan>
      try {
        const artText = await ask(ART_MODEL, buildVectorMessages(outputG, vectorGrammarGuide(grammar, script.length)), VECTOR_MAX_TOKENS, 1500, budget.left, 0.4, /"bg":/g, (visuals) => send({ visuals }))
        const checked = checkVector(applyDraft(parseVectorPlan(artText, script.length), script), script.map((x) => x.say))
        vector = checked.vector
        warnings.push(...checked.warnings)
      } catch (e) {
        console.error('art', e)
        vector = fallbackVector(script.length)
        warnings.push('สร้างภาพไม่สำเร็จ ใช้พื้นหลังสำรองทุกช็อต บทยังอยู่ครบ')
      }
      const dir = directVector(vector, grammar, script.map((x) => x.say))
      vector = dir.vector
      warnings.push(...dir.notes)
      // ภาพมาจาก SVG ของ DeepSeek ส่วนแผนช็อตเดิมให้โค้ดเติมค่าเริ่มต้น
      const directed: ReturnType<typeof parseArt> = { ...parseArt(''), shots: new Map(), art: {}, cast: [] }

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
          { title, hook: script[0].say, tone: '', caption, hashtags: [], look: 'comic', characters: cast.filter((c) => PEOPLE.includes(c.model)).map((c) => ({ ...c, role: characters.find((x) => x.name === c.name)?.role ?? '' })), shots: script.map((s) => ({ sec: readSeconds(s.say), scene: s.scene, say: s.say })) },
          [{ shots: [...directed.shots.values()] }],
        )
        raw = { ...merged.raw, art: directed.art }
      }

      const production = buildProduction(raw, req, userMode ? 1 : MIN_SCRIPT_SHOTS, undefined, !userMode).production
      production.vector = vector
      production.directorPackage = outputG // เก็บเอกสารกลาง G1-G6 ไว้กับโปรเจกต์เพื่อเปิดตรวจ/ผลิตซ้ำได้
      if (userMode) assertScriptIntact(req.script!, production)
      else assertNarrationIntact(production.plan, production)
      production.meta.neurons = budget.summary()
      production.meta.direction = { grammar: grammar.id, fixes: dir.changes.length, notes: dir.changes.slice(0, 40).map((c) => `#${c.n} ${c.field}=${c.to} (${c.rule.split(':').slice(2).join(':')})`) }

      const id = crypto.randomUUID()
      outputG.g1.projectId = id
      production.directorPackage = outputG
      let saved = true
      try {
        await saveProject(db, id, production)
        await db.prepare('INSERT INTO owners (project,user) VALUES (?,?)').bind(id, user!.id).run()
      } catch (e) {
        console.error('save', e)
        saved = false
        warnings.push('บันทึกโปรเจกต์ไม่สำเร็จ ให้กดบันทึกอีกครั้งที่หน้า Story Setup')
      }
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

