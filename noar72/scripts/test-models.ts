// Model orchestration, budget and SVG safety tests. No paid inference is called.
import { allot, capAi, messagesChars, neurons, QUESTION_BUDGET, GENERATE_BUDGET, readUsage } from '../shared/budget'
import { ART_MODEL, SCRIPT_MODEL, VISUAL_MODEL, QUESTION_MAX_TOKENS, buildProduction, buildQuestionMessages, mergeStagedPlan, parseRequest } from '../shared/director'
import { parseArt, parseScript, scriptMessages } from '../shared/directors'
import { cleanSvg } from '../shared/svg-art'
import { applyVisualPatch, buildMuseReviewMessages, buildVectorRepairMessages, inspectVectorQuality, parseVisualReview, type VectorPlan } from '../shared/vector-scenes'
import { buildOutputG } from '../shared/pipeline'

let failed = 0
const ok = (c: unknown, m: string) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) failed++ }

const goodSvg = '<svg viewBox="0 0 100 100"><rect x="10" y="10" width="80" height="80" fill="#e33" onclick="x()"/></svg>'
ok(cleanSvg(goodSvg)?.includes('width="100"') && !cleanSvg(goodSvg)!.includes('onclick'), 'SVG ดีผ่าน และตัด onclick')
for (const [bad, why] of [
  ['<svg viewBox="0 0 1 1"><script>x</script></svg>', 'script'], ['<svg viewBox="0 0 1 1"><image href="http://a"/></svg>', 'image'],
  ['<svg viewBox="0 0 1 1"><g>', 'ตัดกลาง'], ['<svg><path d="M0 0"/></svg>', 'ไม่มี viewBox'], ['<svg viewBox="0 0 1 1">hello</svg>', 'ข้อความ'],
]) ok(cleanSvg(bad) === null, `ปฏิเสธ SVG: ${why}`)

const req = parseRequest({ topic: '7วิธีหนีแฟนเที่ยว', genre: 'whatif', voice: 'male', music: 'auto', brief: 'ตลก จบหักมุม' })
const scriptText = ['T|7 วิธีหนีแฟนเที่ยว', 'C|ต้น|จอมวางแผน|species=มนุษย์;colors=น้ำเงิน,ครีม', 'C|ฟ้า|จอมจับผิด|species=มนุษย์;colors=ชมพู,ขาว',
  ...Array.from({ length: 20 }, (_, i) => `S|${i < 10 ? 'ห้องนั่งเล่น' : 'ร้านอาหาร'}|ต้นลองวิธีที่ ${i + 1} แต่ฟ้ารู้ทันแบบใหม่อีกแล้ว`), 'E|จะรอดไหม'].join('\n')
const draft = parseScript(scriptText)
ok(draft.shots.length === 20 && draft.characters.length === 2 && draft.title, 'อ่านบทจาก GPT-OSS ได้')
const directorPrompt = scriptMessages(req)[0].content
ok(directorPrompt.includes('ChatGPT Master Director') && directorPrompt.includes('Hook') && directorPrompt.includes('Character Bible'), 'Master Director prompt มี narrative, character และ quality constraints')

const artText = ['C|ต้น|modern_man', 'C|ฟ้า|modern_woman', ...draft.shots.map((s) => `V|${s.n}|bedroom_day|modern_man,modern_woman|mid|drift|worry|think|phone|-|-|-|${s.n === 2 ? 'box@right' : '-'}`), `A|box|${goodSvg}`].join('\n')
const parsedArt = parseArt(artText)
ok(parsedArt.shots.size === 20 && parsedArt.cast.length === 2 && parsedArt.art.box, 'อ่านภาพและ SVG ได้')

const merged = mergeStagedPlan({ title: draft.title, characters: parsedArt.cast, shots: draft.shots.map((s) => ({ sec: 5, scene: s.scene, say: s.say })) }, [{ shots: [...parsedArt.shots.values()] }])
const { production } = buildProduction({ ...merged.raw, art: parsedArt.art }, req, 14, undefined, true)
ok((production.story as any).art?.box && (production.story as any).shots[1].art?.id === 'box', 'SVG ไปถึง story ของเอนจิน')
ok(production.meta.model === SCRIPT_MODEL && production.meta.assistantModel === ART_MODEL && production.meta.visualModel === VISUAL_MODEL, 'production meta ระบุ GPT, Muse, DeepSeek ถูกต้อง')

const g = buildOutputG({ title: 'NOAR test', genre: 'other', locations: [{ id: 'L1', name: 'ห้องนั่งเล่น', props: 'โซฟา+หน้าต่าง+โคมไฟ', light: 'อุ่นจากซ้าย', crowd: '' }] }, draft.characters, draft.shots.map((s) => ({ scene: s.scene, say: s.say })))
const actor = goodSvg.replace('0 0 100 100', '0 0 60 100')
const bg = goodSvg.replace('0 0 100 100', '0 0 108 192')
const plan: VectorPlan = { art: { bg1: bg, a1: actor, a11: actor.replace('#e33', '#3e3') }, shots: draft.shots.map(() => ({ bg: 'bg1', actors: ['a1'], cam: 'still' })) }
const musePrompt = buildMuseReviewMessages(g, plan)
ok(musePrompt[0].content.includes('NOT a raster screenshot') && musePrompt[1].content.includes('productionBrief'), 'Muse ได้รับ brief และตรวจ source อย่างตรงไปตรงมา')
const review = parseVisualReview(JSON.stringify({ score: 75, issues: ['weak focal point'], fixes: [{ assetId: 'bg1', priority: 'high', problem: 'weak focal point', instruction: 'move the hero object to the center' }], notes: [] }))
ok(review.score === 75 && review.fixes.length === 1, 'อ่านผล Visual Review')
const repairPrompt = buildVectorRepairMessages(g, plan, review)
ok(repairPrompt[1].content.includes('originalAssets'), 'DeepSeek repair ได้รับ SVG ต้นฉบับเฉพาะ asset')
const patched = applyVisualPatch(plan, JSON.stringify({ art: { bg1: bg.replace('#e33', '#3366cc') } }))
ok(patched.changed.includes('bg1') && patched.vector.art.bg1.includes('#3366cc'), 'รับ SVG patch ที่ผ่าน sanitizer')
const rejected = applyVisualPatch(plan, JSON.stringify({ art: { bg1: '<svg><script/></svg>' } }))
ok(rejected.changed.length === 0 && rejected.vector.art.bg1 === bg, 'patch ที่ไม่ปลอดภัยไม่ทับภาพเดิม')
ok(inspectVectorQuality(plan, g).score >= 0, 'Source-level SVG quality audit ทำงาน')

const scriptMsgs = scriptMessages(req)
const gptMax = allot(SCRIPT_MODEL, GENERATE_BUDGET - 1200 - 350, messagesChars(scriptMsgs), 9000, 700)
const museMsgs = [{ role: 'system', content: 'review' }, { role: 'user', content: 'svg'.repeat(1000) }]
const museMax = allot(VISUAL_MODEL, 1000, messagesChars(museMsgs), 1100, 160)
const dsMsgs = [{ role: 'system', content: 'draw' }, { role: 'user', content: 'brief'.repeat(1000) }]
const dsMax = allot(ART_MODEL, 4500, messagesChars(dsMsgs), 9000, 1500)
ok(gptMax >= 700, `GPT-OSS ได้ output budget ${gptMax}`)
ok(museMax >= 160, `Muse Ember ได้ output budget ${museMax}`)
ok(dsMax >= 1500, `DeepSeek 1214 ได้ output budget ${dsMax}`)
ok(allot(SCRIPT_MODEL, QUESTION_BUDGET, messagesChars(buildQuestionMessages(req)), QUESTION_MAX_TOKENS, 300) >= 300, 'ขั้นถาม GPT-OSS ได้งบเพียงพอ')

const calls: any[] = []
const c = capAi({ async run(model, input: any) { calls.push({ model, input }); return { response: '', usage: { prompt_tokens: 500, completion_tokens: 400 } } } }, GENERATE_BUDGET)
await c.run(SCRIPT_MODEL, { messages: scriptMsgs, max_tokens: gptMax })
await c.run(ART_MODEL, { messages: dsMsgs, max_tokens: dsMax })
const muse = capAi({ async run(model, input: any) { calls.push({ model, input }); return { output: [{ type: 'message', content: [{ type: 'output_text', text: 'ok' }] }], usage: { input_tokens: 500, output_tokens: 400 } } } }, 1000)
await muse.run(VISUAL_MODEL, { input: museMsgs, max_output_tokens: museMax, reasoning: { effort: 'high' } })
ok(calls[0].input.reasoning_effort === 'high' && calls[1].input.reasoning_effort === 'low', 'กำหนด reasoning ของ GPT และ DeepSeek')
ok(calls[2].input.max_output_tokens === museMax && calls[2].input.reasoning.effort === 'high', 'Muse ใช้ Responses API payload ถูกต้อง')
await c.run(SCRIPT_MODEL, { messages: scriptMsgs, max_tokens: gptMax, reasoning_effort: 'low' })
ok(calls[calls.length - 1].input.reasoning_effort === 'low', 'ผู้เรียกกำหนด reasoning_effort ของ GPT-OSS เองได้ (บทใช้ low)')
ok(c.used <= GENERATE_BUDGET && c.used >= neurons(ART_MODEL, 500, 1), `เพดานงบรวมไม่เกิน (${c.used.toFixed(1)} ≤ ${GENERATE_BUDGET})`)
ok(readUsage({ usage: { input_tokens: 10, output_tokens: 20 } })?.out === 20, 'อ่าน usage แบบ Responses API')
const failedCall = capAi({ async run() { throw new Error('provider unavailable') } }, 930)
await failedCall.run(SCRIPT_MODEL, { messages: scriptMsgs, max_tokens: 100 }).catch(() => {})
ok(failedCall.used === 0, 'เรียกไม่สำเร็จคืนงบที่จองไว้')
process.exit(failed ? 1 : 0)
