import { ART_MODEL } from '../../shared/director'
import { applyVisualPatch, buildVectorRepairMessages, inspectVectorQuality, parseVisualReview } from '../../shared/vector-scenes'
import { auditProduction, visualReviewSignature } from '../../shared/production-audit'
import { compareCharacterDna } from '../../shared/advanced-audit'
import { consume, today } from '../../server/auth'
import { logAi } from '../../server/usage'
import { DEEPSEEK_CAP, capAi, neurons } from '../../shared/budget'
import { HttpError, guard, json, readJson, saveProjectIfUnchanged, createProjectSnapshot } from '../../server/lib'

const IMAGE_MAX = 3_000_000
const isRecord = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v)

/** POST /api/visual-review — real rendered contact sheet -> Meta Muse Ember vision -> guarded DeepSeek repair. */
export const onRequestPost = guard(async ({ request, env, user }, db) => {
  if (!env.MUSE_API_KEY) throw new HttpError(503, 'muse_not_configured', 'ยังไม่ได้ตั้ง Secret MUSE_API_KEY สำหรับ Muse Vision Review')
  const body = await readJson(request, IMAGE_MAX + 20_000)
  if (!isRecord(body) || typeof body.projectId !== 'string' || !/^[0-9a-f-]{20,40}$/i.test(body.projectId))
    throw new HttpError(400, 'bad_request', 'ข้อมูลโปรเจกต์ไม่ถูกต้อง')
  if (typeof body.image !== 'string' || body.image.length > IMAGE_MAX || !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(body.image))
    throw new HttpError(400, 'bad_image', 'ภาพ Contact Sheet ต้องเป็น JPEG/PNG/WebP base64 และมีขนาดไม่เกินกำหนด')

  const row = await db.prepare('SELECT data FROM projects WHERE id=?').bind(body.projectId).first<{ data: string }>()
  if (!row || (user!.plan !== 'admin' && !(await db.prepare('SELECT 1 AS x FROM owners WHERE project=? AND user=?').bind(body.projectId, user!.id).first())))
    throw new HttpError(404, 'not_found', 'ไม่พบโปรเจกต์')
  let production: any
  try { production = JSON.parse(row.data) } catch { throw new HttpError(500, 'corrupt_project', 'ข้อมูลโปรเจกต์เสียหาย') }
  const outputG = production?.directorPackage
  const vector = production?.vector
  if (!outputG || !vector?.art || !Array.isArray(vector.shots)) throw new HttpError(409, 'missing_vector', 'โปรเจกต์นี้ไม่มี Director Package หรือ SVG Vector สำหรับซ่อม')
  if (typeof body.signature !== 'string' || body.signature !== visualReviewSignature(production))
    throw new HttpError(409, 'save_before_visual_review', 'ข้อมูลในสตูดิโอยังไม่ตรงกับเวอร์ชันที่บันทึกบนเซิร์ฟเวอร์ กรุณาบันทึกโปรเจกต์ก่อนตรวจภาพด้วย Muse')

  const refund = await consume(db, user!, request, 'ai')
  let museSucceeded = false
  try {
    const context = {
      title: outputG.title,
      style: outputG.g1?.stylePreset,
      palette: outputG.g1?.colorPalette,
      lighting: outputG.g1?.lightingDirection,
      characters: outputG.g2,
      locations: outputG.g1?.locations,
      shots: vector.shots.map((s: any, i: number) => ({ shot: i + 1, bg: s.bg, actors: s.actors, camera: s.cam, size: s.size, subtitle: s.sub, card: s.card?.type ?? null })),
      assets: Object.entries(vector.art).map(([id, svg]: [string, any]) => ({ id, viewBox: svg.match(/viewBox="([^"]+)"/)?.[1] ?? '', shapes: (svg.match(/<(?:path|circle|ellipse|rect|polygon|polyline|line)\b/g) ?? []).length, source: svg.length <= 4200 ? svg : `${svg.slice(0, 2100)} [middle omitted] ${svg.slice(-2100)}` })),
      narrationLocked: true,
    }
    const instructions = `You are NOAR's senior animation art director. You are given a REAL RENDERED CONTACT SHEET image with one numbered panel per shot, plus the production data and SVG asset IDs. Inspect the pixels in the image, not just the source summaries. Evaluate mobile-size readability, focal hierarchy, character visibility and identity continuity, depth, lighting, color harmony, safe zones for captions, scene continuity, repeated or empty-looking panels, and whether the rendered panel matches the intended shot map. Do not invent story facts or text. Return JSON only: {"score":0-100,"issues":["..."],"fixes":[{"assetId":"bg1","priority":"critical|high|medium","problem":"...","instruction":"..."}],"notes":["..."]}. Only recommend changes to existing listed asset IDs. Maximum 8 fixes, sorted by impact. If a defect is not fixable by editing an existing SVG asset, describe it in issues and do not fabricate an asset ID. Never change narration, shot order, or character identity.`
    const response = await fetch('https://api.meta.ai/v1/responses', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.MUSE_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'muse-ember-1.1',
        store: false,
        max_output_tokens: 1800,
        reasoning: { effort: 'low' },
        input: [
          { role: 'developer', content: [{ type: 'input_text', text: instructions }] },
          { role: 'user', content: [
            { type: 'input_text', text: `Review this rendered contact sheet. Each panel is labelled SHOT 1, SHOT 2, etc. Production context:\n${JSON.stringify(context)}` },
            { type: 'input_image', image_url: body.image, detail: 'high' },
          ] },
        ],
      }),
      signal: AbortSignal.timeout(45_000),
    })
    if (!response.ok) throw new HttpError(502, 'muse_request_failed', `Muse Vision API ตอบกลับ ${response.status}; ตรวจสิทธิ์และเครดิตของ Meta Model API`)
    const payload: any = await response.json()
    museSucceeded = true
    const text = (payload?.output ?? []).filter((x: any) => x?.type === 'message').flatMap((x: any) => x.content ?? []).filter((x: any) => x?.type === 'output_text').map((x: any) => x.text ?? '').join('\n') || String(payload?.output_text ?? '')
    const review = parseVisualReview(text)
    const inputTokens = Number(payload?.usage?.input_tokens ?? 0)
    const outputTokens = Number(payload?.usage?.output_tokens ?? 0)
    const museNeurons = inputTokens > 0 || outputTokens > 0 ? neurons('meta/muse-ember-1.1', inputTokens, outputTokens) : 0
    await logAi(db, { user: user!.id, kind: 'visual_review', project: body.projectId, source: 'muse-raster', neurons: museNeurons, steps: [{ model: 'muse-ember-1.1', inputTokens, outputTokens, measured: inputTokens > 0 || outputTokens > 0 }], day: today() })
    if (review.issues.includes('Muse review response was not valid JSON')) throw new HttpError(502, 'muse_invalid_response', 'Muse ส่งผลตรวจที่ไม่ใช่ JSON ตามสัญญา')

    let patchedAssets: string[] = []
    let repairRejected: string[] = []
    let repairSkipped = false
    // Immutable baseline: repair is allowed to change existing SVG strings only.
    const immutableBaseline = JSON.stringify({
      narration: production.plan?.shots?.map((s: any) => s.say) ?? [],
      timelineNarration: production.timeline?.map((s: any) => s.say) ?? [],
      characters: production.characters ?? [],
      planCharacters: production.plan?.characters ?? [],
      directorPackage: production.directorPackage ?? null,
      vectorShots: vector.shots,
    })
    const dnaBefore = vector.art
    const repairableFixes = review.fixes.filter(f => !!vector.art[f.assetId] && vector.art[f.assetId].length <= 14_000)
    if (repairableFixes.length && env.AI) {
      const repairMessages = buildVectorRepairMessages(outputG, vector, { ...review, fixes: repairableFixes })
      if (repairMessages.length) {
        // ผ่านเพดาน Neurons เหมือนขั้นสร้างเรื่อง (เดิมเรียก env.AI ตรงๆ ไม่มีเพดานและไม่บันทึกค่าใช้จ่าย)
        const capped = capAi(env.AI, DEEPSEEK_CAP)
        let repaired: any
        try {
          repaired = await capped.run(ART_MODEL, { messages: repairMessages, max_tokens: 7000, max_completion_tokens: 7000, temperature: 0.18 })
        } catch (e) {
          // Muse ตรวจสำเร็จและหักโควตาไปแล้ว: ไม่ทิ้งผลตรวจเพราะซ่อมไม่สำเร็จ
          console.error('visual-review repair', e)
          repairRejected.push('DeepSeek ซ่อม SVG ไม่สำเร็จในรอบนี้ (เก็บ SVG เดิมไว้)')
        }
        if (capped.used > 0) await logAi(db, { user: user!.id, kind: 'visual_review', project: body.projectId, source: 'muse-repair', neurons: capped.used, steps: [{ model: ART_MODEL, measured: false }], day: today() })
        const repairText = String(repaired?.response ?? repaired?.choices?.[0]?.message?.content ?? '')
        const patch = applyVisualPatch(vector, repairText)
        repairRejected = [...repairRejected, ...patch.rejected]
        if (patch.changed.length) {
          const before = inspectVectorQuality(vector, outputG)
          const after = inspectVectorQuality(patch.vector, outputG)
          const immutableAfter = JSON.stringify({
            narration: production.plan?.shots?.map((s: any) => s.say) ?? [],
            timelineNarration: production.timeline?.map((s: any) => s.say) ?? [],
            characters: production.characters ?? [],
            planCharacters: production.plan?.characters ?? [],
            directorPackage: production.directorPackage ?? null,
            vectorShots: patch.vector.shots,
          })
          const dnaDrift = compareCharacterDna(dnaBefore, patch.vector.art)
          if (after.score >= before.score && after.issues.length <= before.issues.length && immutableBaseline === immutableAfter && dnaDrift.length === 0) {
            production.vector = patch.vector
            patchedAssets = patch.changed
          } else {
            repairRejected.push('regression gate rejected the patch')
            repairRejected.push(...dnaDrift.slice(0, 4))
            if (immutableBaseline !== immutableAfter) repairRejected.push('immutable script/character/shot-map content changed')
          }
        }
      }
    } else if (review.fixes.length) repairSkipped = true
    production.meta ??= {}
    const sourceAudit = inspectVectorQuality(production.vector, outputG)
    production.meta.quality = {
      ...(production.meta.quality ?? {}), reviewed: true,
      score: Math.round((review.score + sourceAudit.score) / 2),
      issues: [...sourceAudit.issues, ...review.issues].slice(0, 20),
      notes: [...sourceAudit.notes, ...review.notes].slice(0, 20),
      visualAudit: production.meta.quality?.visualAudit ?? false,
      rasterAudit: true,
    }
    production.meta.audit = auditProduction(production)
    await createProjectSnapshot(db, body.projectId, row.data, 'ก่อน Muse Vision ตรวจและซ่อม SVG')
    await saveProjectIfUnchanged(db, body.projectId, row.data, production)
    return json({
      ok: true,
      review: { score: review.score, issues: review.issues, notes: review.notes, fixes: review.fixes },
      patchedAssets, repairRejected, repairSkipped,
      saved: true,
      production,
      audit: production.meta.audit,
      usage: payload?.usage ? { input_tokens: payload.usage.input_tokens, output_tokens: payload.usage.output_tokens } : null,
      privacy: 'Contact Sheet ส่งให้ Meta Model API เพื่อตรวจแบบ store:false; เซิร์ฟเวอร์ NOAR ไม่บันทึกภาพนี้',
    })
  } catch (error) {
    if (!museSucceeded) await refund()
    throw error
  }
})
