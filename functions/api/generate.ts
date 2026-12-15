import {
  ART_MODEL, SCRIPT_MODEL, VISUAL_MODEL, DirectorError, PEOPLE, assertNarrationIntact, assertScriptIntact, buildProduction, mergeScriptPlan,
  mergeStagedPlan, parseRequest, readSeconds, splitScript,
} from '../../shared/director'
import { VECTOR_MAX_TOKENS, buildVectorMessages, parseVectorPlan, applyDraft, buildMuseReviewMessages, parseVisualReview, buildVectorRepairMessages, applyVisualPatch, inspectVectorQuality } from '../../shared/vector-scenes'
import { buildOutputG, validateOutputG, checkVector, fallbackVector, topicCoverage, shotScenes } from '../../shared/pipeline'
import { pickGrammar, grammarPrompt } from '../../shared/skill/direction'
import { readSkill } from '../../server/skill-reader'
import skillPack from '../../public/brain/skill.json'
import { directVector, vectorGrammarGuide } from '../../shared/vector-direct'
import { parseArt, parseScript, scriptMessages } from '../../shared/directors'
import { BOOST_STORY_BUDGET, Budget, GENERATE_BUDGET, allot, capAi, messagesChars, readUsage, GPT_CAP, MUSE_CAP, DEEPSEEK_CAP } from '../../shared/budget'
import { consume, readBoost, today } from '../../server/auth'
import { HttpError, guard, readJson, saveProject } from '../../server/lib'
import { logAi } from '../../server/usage'
import { auditProduction } from '../../shared/production-audit'

// POST /api/generate — GPT-OSS Director → DeepSeek SVG first pass → Muse visual audit → DeepSeek repair → Renderer
//   USER SCRIPT: บทพูดล็อกตามต้นฉบับ; DeepSeek วาด, Muse ตรวจ, DeepSeek ซ่อม
const ART_RESERVE = 4500 // กันเพดานรวม DeepSeek first pass + repair
const MUSE_RESERVE = 600 // กันงบให้ Muse ตรวจแบบและ SVG source
const REPAIR_RESERVE = 1800 // กันงบ DeepSeek สำหรับซ่อม asset ที่มีผลต่อภาพมากที่สุด
const SCRIPT_MAX_TOKENS = 20000 // reasoning + บททั้งเรื่อง (T/D/C/L/S/V/A/M/E ภาษาไทยกินโทเคนมาก); allot() คุมงบจริง ราว 545 หน่วยจาก GPT_CAP 1700
const MUSE_MAX_TOKENS = 1100
const REPAIR_MAX_TOKENS = 9000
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

  let lastRun: { finish?: string; reasoningChars: number; maxTokens: number; outChars: number } | undefined
  /** Call the correct Workers AI surface for each model, normalize its response, and account usage. */
  const ask = async (model: string, messages: { role: string; content: string }[], cap: number, minOut: number, limit: number, temperature: number, marker: RegExp, onCount: (n: number) => void, effort?: 'low' | 'medium' | 'high') => {
    const inChars = messagesChars(messages)
    const max = allot(model, limit, inChars, cap, minOut)
    if (!max) throw new DirectorError('over_budget', `งบ AI ไม่พอสำหรับขั้น ${model}`)
    const isMuse = model === VISUAL_MODEL
    let r: unknown = await capped.run(model, isMuse
      ? { input: messages, max_output_tokens: max, temperature: 1, reasoning: { effort: 'high' }, store: false }
      : { messages, max_tokens: max, max_completion_tokens: max, temperature, stream: true, ...(effort ? { reasoning_effort: effort } : {}) })
    let out = ''
    if (r instanceof ReadableStream) {
      const streamResult = await readStream(r, marker, onCount)
      lastRun = { finish: streamResult.finish, reasoningChars: streamResult.reasoningChars, maxTokens: max, outChars: streamResult.text.length }
      out = streamResult.text
      r = { response: streamResult.text, ...(streamResult.usage ? { usage: streamResult.usage } : {}) }
    } else if (isMuse) {
      const response = r as any
      out = (response?.output ?? []).filter((x: any) => x?.type === 'message').flatMap((x: any) => x.content ?? []).filter((x: any) => x?.type === 'output_text').map((x: any) => x.text ?? '').join('\n')
        || String(response?.output_text ?? response?.response ?? '')
    } else out = String((r as any)?.response ?? (r as any)?.choices?.[0]?.message?.content ?? '')
    budget.record(model, inChars, r, readUsage(r) ? out : 'x'.repeat(max * 2), max)
    return out
  }

  const work = async () => {
    const warnings: string[] = []
    const topicGrammar = pickGrammar(`${req.topic} ${req.brief ?? ''}`, req.genre)
    try {
      // ── 1) GPT-OSS-20B Master Director (บทผู้ใช้ล็อกตามต้นฉบับ) ──
      let title = req.topic, caption = ''
      let directorDirection: ReturnType<typeof parseScript>['direction']
      let assets: { id: string; draw: string }[] | undefined
      let soundDesign: ReturnType<typeof parseScript>['soundDesign']
      let characters: ReturnType<typeof parseScript>['characters'] = []
      let locations: ReturnType<typeof parseScript>['locations']
      let script: ReturnType<typeof parseScript>['shots']
      if (userMode) {
        script = segs.map((s) => ({ n: s.n, scene: s.sceneHint ?? '', say: s.say, who: s.who }))
        characters = [...new Set(segs.map((s) => s.who).filter((x): x is string => !!x))].map((name) => ({ name, role: '' }))
      } else {
        send({ stage: 'creator', model: SCRIPT_MODEL, detail: 'GPT-OSS-20B กำลังคิดบทและกำกับ Storyboard' })
        const scriptLimit = () => Math.min(GPT_CAP, budget.left - ART_RESERVE - MUSE_RESERVE)
        const writeScript = (effort: 'low' | 'medium') => ask(SCRIPT_MODEL, scriptMessages(req, grammarPrompt(topicGrammar)), SCRIPT_MAX_TOKENS, 700, scriptLimit(), 0.8, /^S\|/gm, (shots) => send({ shots }), effort)
        let draft = parseScript(await writeScript('low')) // low: reasoning แบบ high กินโทเคนหมดก่อนเขียนช็อตแรก
        if (draft.shots.length < MIN_SCRIPT_SHOTS && scriptLimit() > 300) {
          console.error('script retry', lastRun, draft.shots.length)
          send({ stage: 'creator', model: SCRIPT_MODEL, detail: `GPT-OSS-20B ได้ ${draft.shots.length} ช็อต กำลังลองเขียนบทอีกรอบ` })
          const again = parseScript(await writeScript('low'))
          if (again.shots.length > draft.shots.length) draft = again
        }
        if (draft.shots.length < MIN_SCRIPT_SHOTS) {
          const why = lastRun?.finish === 'length'
            ? `โมเดลใช้โทเคนหมด (${lastRun.maxTokens}) ระหว่างคิด/เขียน — reasoning ${lastRun.reasoningChars} ตัวอักษร, เนื้อบท ${lastRun.outChars} ตัวอักษร`
            : `ไม่พบบรรทัดช็อต S| ในคำตอบ (finish=${lastRun?.finish ?? 'unknown'}, เนื้อบท ${lastRun?.outChars ?? 0} ตัวอักษร)`
          throw new DirectorError('invalid_plan', `GPT-OSS-20B เขียนได้ ${draft.shots.length} ช็อต (ต้องอย่างน้อย ${MIN_SCRIPT_SHOTS}): ${why}`)
        }
        if (draft.shots.length < 14) warnings.push(`บทได้ ${draft.shots.length} ช็อต สั้นกว่าปกติ`)
        script = draft.shots; characters = draft.characters; assets = draft.assets; title = draft.title || req.topic; caption = draft.caption; directorDirection = draft.direction; soundDesign = draft.soundDesign; locations = draft.locations
        send({ stage: 'creator', model: SCRIPT_MODEL, detail: 'GPT-OSS-20B เขียนบทและ Character Bible เสร็จ', neurons: budget.spent, budget: budget.total })
      }

      const outputG = buildOutputG({ title, genre: req.genre, brief: req.brief, mode: directorDirection?.mode ?? (req.genre === 'history' || req.genre === 'whatif' || req.genre === 'legend' ? 'STORY' : 'MIX'), targetAudience: directorDirection?.targetAudience, emotionalDirection: directorDirection?.emotionalDirection, visualStyle: directorDirection?.visualStyle, stylePreset: directorDirection?.stylePreset, colorPalette: directorDirection?.colorPalette, lightingDirection: directorDirection?.lightingDirection, cameraLanguage: directorDirection?.cameraLanguage, narrativeStructure: directorDirection?.narrativeStructure, pacingStrategy: directorDirection?.pacingStrategy, endingType: directorDirection?.endingType, soundDesign: soundDesign, locations }, characters, script)
      if (assets) outputG.assets = assets
      const check = validateOutputG(outputG, script)
      if (check.status === 'BLOCKED') throw new DirectorError('invalid_plan', `OUTPUT G ไม่ผ่าน: ${check.errors.join(', ')}`)
      warnings.push(...check.warnings)

      // ── 2) DeepSeek สร้าง SVG first pass ──
      const grammar = pickGrammar(`${req.topic} ${req.brief ?? ''} ${script.slice(0, 8).map((x) => x.say).join(' ')}`, req.genre)
      if (!userMode) warnings.push(...topicCoverage(req.topic, script.map((x) => x.say)))
      send({ stage: 'visual', model: ART_MODEL, detail: 'DeepSeek 1214 กำลังสร้างฉาก ตัวละคร และ SVG assets', visuals: 0 })
      let vector: ReturnType<typeof parseVectorPlan>
      try {
        const artText = await ask(ART_MODEL, buildVectorMessages(outputG, vectorGrammarGuide(grammar, script.length, readSkill(skillPack as Record<string, string>, grammar).text)), VECTOR_MAX_TOKENS, 1500, Math.min(DEEPSEEK_CAP - REPAIR_RESERVE, budget.left - MUSE_RESERVE - REPAIR_RESERVE), 0.35, /"bg":/g, (visuals) => send({ visuals }))
        const checked = checkVector(applyDraft(parseVectorPlan(artText, script.length), script, shotScenes(outputG)), script.map((x) => x.say))
        vector = checked.vector
        warnings.push(...checked.warnings)
      } catch (e) {
        console.error('art', e)
        vector = fallbackVector(script.length, shotScenes(outputG))
        warnings.push('สร้างภาพไม่สำเร็จ ใช้พื้นหลังสำรองทุกช็อต บทยังอยู่ครบ')
      }

      // Apply deterministic shot/layout rules before visual review so Muse sees the final shot map.
      const dir = directVector(vector, grammar, script.map((x) => x.say))
      vector = dir.vector
      warnings.push(...dir.notes)

      // ── 3) Muse Ember visual supervision (SVG source/design audit) ──
      let visualReview: ReturnType<typeof parseVisualReview> | undefined
      if (Object.keys(vector.art).length && budget.left > 100) {
        send({ stage: 'assistant', model: VISUAL_MODEL, detail: 'Muse Ember 1.1 กำลังตรวจองค์ประกอบภาพและความคงที่ของตัวละคร' })
        try {
          const reviewText = await ask(VISUAL_MODEL, buildMuseReviewMessages(outputG, vector), MUSE_MAX_TOKENS, 160, Math.min(MUSE_CAP, budget.left - REPAIR_RESERVE), 1, /\"assetId\":/g, () => {})
          visualReview = parseVisualReview(reviewText)
          if (visualReview.fixes.length) {
            const repairable = visualReview.fixes.some((f) => !!vector.art[f.assetId] && vector.art[f.assetId].length <= 14000)
            if (repairable && budget.left > 120) {
              send({ stage: 'assistant', model: ART_MODEL, detail: `DeepSeek 1214 กำลังซ่อม SVG ตามผลตรวจของ Muse (${visualReview.fixes.length} จุด)` })
              const repairText = await ask(ART_MODEL, buildVectorRepairMessages(outputG, vector, visualReview), REPAIR_MAX_TOKENS, 250, Math.min(DEEPSEEK_CAP, budget.left), 0.2, /\"assetId\":/g, () => {})
              const patched = applyVisualPatch(vector, repairText)
              if (patched.changed.length) {
                const before = inspectVectorQuality(vector, outputG)
                const after = inspectVectorQuality(patched.vector, outputG)
                if (after.score >= before.score && after.issues.length <= before.issues.length) {
                  vector = patched.vector
                  warnings.push(`Muse ตรวจพบ ${visualReview.fixes.length} จุด; DeepSeek ซ่อม SVG สำเร็จ ${patched.changed.length} assets และผ่าน structural regression gate`)
                } else warnings.push('SVG patch ทำให้ structural QA แย่ลง จึงยกเลิก patch และเก็บภาพรอบแรกไว้')
              } else warnings.push('Muse พบจุดที่ควรแก้ แต่ DeepSeek ส่ง patch ที่ไม่ผ่านการตรวจ จึงเก็บ SVG รอบแรกไว้')
              if (patched.rejected.length) warnings.push(...patched.rejected.slice(0, 3).map((x) => `SVG repair: ${x}`))
            } else warnings.push('Muse พบจุดที่ควรแก้ แต่ไม่มีงบหรือ SVG asset ที่เหมาะกับการซ่อมรอบนี้')
          }
        } catch (e) {
          console.error('visual-supervisor', e)
          warnings.push('Muse Visual Supervisor ใช้งานไม่ได้ในรอบนี้; ใช้ SVG ที่ DeepSeek สร้างและผ่านด่านโค้ดแทน')
        }
      }

      const sourceAudit = inspectVectorQuality(vector, outputG)
      warnings.push(...sourceAudit.issues.map((x) => `SVG Quality: ${x}`), ...sourceAudit.notes.map((x) => `SVG Note: ${x}`))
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
      production.meta.audit = auditProduction(production)
      if (production.meta.audit.status !== 'PASS') warnings.push(`Production Integrity: ${production.meta.audit.status} · ${production.meta.audit.counts.critical} critical / ${production.meta.audit.counts.warning} warnings`)
      production.directorPackage = outputG // เก็บเอกสารกลาง G1-G6 ไว้กับโปรเจกต์เพื่อเปิดตรวจ/ผลิตซ้ำได้
      if (userMode) assertScriptIntact(req.script!, production)
      else assertNarrationIntact(production.plan, production)
      production.meta.neurons = budget.summary()
      const museAuditSucceeded = !!visualReview && !visualReview.issues.includes('Muse review response was not valid JSON')
      const qualityScore = museAuditSucceeded && visualReview!.score > 0 ? Math.round((sourceAudit.score + visualReview!.score) / 2) : sourceAudit.score
      production.meta.quality = { reviewed: true, score: qualityScore, issues: [...sourceAudit.issues, ...(visualReview?.issues ?? [])].slice(0, 20), notes: [...sourceAudit.notes, ...(visualReview?.notes ?? [])].slice(0, 20), visualAudit: museAuditSucceeded }
      production.meta.direction = { grammar: grammar.id, fixes: dir.changes.length, notes: dir.changes.slice(0, 40).map((c) => `#${c.n} ${c.field}=${c.to} (${c.rule.split(':').slice(2).join(':')})`) }

      send({ stage: 'review', model: 'NOAR Quality Gate', detail: `ตรวจ SVG และความต่อเนื่องเสร็จ คะแนนคุณภาพ ${qualityScore}/100` })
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
      // ถ้าคืนโควตา/บันทึกล้มเหลว ต้องไม่ทำให้ผู้ใช้ไม่ได้รับข้อความ error (เดิม stream จะปิดเงียบๆ)
      await refund().catch((x) => console.error('refund', x))
      await logAi(db, { user: user!.id, kind: 'story_failed', source: req.source ?? 'ai', neurons: budget.spent, steps: budget.steps, day: today() }).catch(() => {})
      const detail = String(e instanceof Error ? e.message : e).slice(0, 200)
      send({ error: e instanceof DirectorError ? e.message : `เรียก Workers AI ไม่สำเร็จ (โมเดลนี้ต้องใช้ Workers Paid หรือเครดิต AI Gateway): ${detail}` })
    } finally {
      writer.close().catch(() => {})
    }
  }
  waitUntil(work().catch((e) => console.error('generate work', e)))
  return new Response(readable, { headers: { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store' } })
})

/** อ่าน SSE ของ Workers AI รวมเป็นข้อความเดียว นับช็อตที่เขียนแล้ว เก็บ usage/finish_reason และขนาด reasoning (แยกจากเนื้อบท) */
async function readStream(stream: ReadableStream, marker: RegExp, onShots: (n: number) => void) {
  const reader = stream.getReader()
  const dec = new TextDecoder()
  let buf = '', text = '', shots = 0, reasoningChars = 0
  let usage: unknown, finish: string | undefined
  const str = (v: unknown) => (typeof v === 'string' ? v : '')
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
      const c = j.choices?.[0]
      if (c?.finish_reason) finish = c.finish_reason
      // เนื้อบทเท่านั้น: response (รูปแบบเดิม) → delta.content → Responses API delta; reasoning แยกนับ ไม่ปนเข้าบท
      text += str(j.response) || str(c?.delta?.content) || str(c?.text) || (j.type === 'response.output_text.delta' ? str(j.delta) : '')
      reasoningChars += str(c?.delta?.reasoning_content).length + str(c?.delta?.reasoning).length + (j.type === 'response.reasoning_text.delta' ? str(j.delta).length : 0)
    }
    const n = text.match(marker)?.length ?? 0
    if (n > shots) onShots((shots = n))
    if (done) return { text, usage, finish, reasoningChars }
  }
}
