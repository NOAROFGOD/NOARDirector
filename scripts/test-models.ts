// ทดสอบผู้กำกับสองตัว ด้วย AI จำลอง (ไม่เสีย Neurons): npx tsx scripts/test-models.ts
import { allot, capAi, messagesChars, neurons, QUESTION_BUDGET, GENERATE_BUDGET } from '../shared/budget'
import { ART_MODEL, SCRIPT_MODEL, QUESTION_MAX_TOKENS, buildProduction, buildQuestionMessages, mergeStagedPlan, parseRequest } from '../shared/director'
import { artMessages, parseArt, parseScript, scriptMessages } from '../shared/directors'
import { cleanSvg } from '../shared/svg-art'

let failed = 0
const ok = (c: unknown, m: string) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) failed++ }

// SVG ต้องถูกกรอง
const good = '<svg viewBox="0 0 100 100"><rect x="10" y="10" width="80" height="80" fill="#e33" onclick="x()"/></svg>'
ok(cleanSvg(good)?.includes('width="100"') && !cleanSvg(good)!.includes('onclick'), 'SVG ดีผ่าน และตัด onclick')
for (const [bad, why] of [
  ['<svg viewBox="0 0 1 1"><script>x</script></svg>', 'script'], ['<svg viewBox="0 0 1 1"><image href="http://a"/></svg>', 'image'],
  ['<svg viewBox="0 0 1 1"><g>', 'ตัดกลาง'], ['<svg><path d="M0 0"/></svg>', 'ไม่มี viewBox'], ['<svg viewBox="0 0 1 1">hello</svg>', 'ข้อความ'],
]) ok(cleanSvg(bad) === null, `ปฏิเสธ SVG: ${why}`)
ok(!cleanSvg('<svg viewBox="0 0 1 1"><rect fill="url(http://a)"/></svg>')!.includes('http://a'), 'ตัดลิงก์ภายนอกใน fill')

const req = parseRequest({ topic: '7วิธีหนีแฟนเที่ยว', genre: 'whatif', voice: 'male', music: 'auto', brief: 'ตลก จบหักมุม' })
const scriptText = ['T|7 วิธีหนีแฟนเที่ยว', 'C|ต้น|จอมวางแผน', 'C|ฟ้า|จอมจับผิด',
  ...Array.from({ length: 20 }, (_, i) => `S|${i < 10 ? 'ห้องนั่งเล่น' : 'ร้านอาหาร'}|ต้นลองวิธีที่ ${i + 1} แต่ฟ้ารู้ทันแบบใหม่อีกแล้ว`), 'E|จะรอดไหม'].join('\n')
const draft = parseScript(scriptText)
ok(draft.shots.length === 20 && draft.characters.length === 2 && draft.title, 'อ่านบทจาก GLM ได้')

const artText = ['C|ต้น|modern_man', 'C|ฟ้า|modern_woman',
  ...draft.shots.map((s) => `V|${s.n}|bedroom_day|modern_man,modern_woman|mid|drift|worry|think|phone|-|-|-|${s.n === 2 ? 'box@right' : '-'}`), `A|box|${good}`].join('\n')
const d = parseArt(artText)
ok(d.shots.size === 20 && d.cast.length === 2 && d.art.box, 'อ่านภาพและ SVG จาก DeepSeek ได้')
ok(parseArt(artText.slice(0, artText.length - 30)).shots.size === 20, 'SVG ถูกตัดกลาง ช็อตยังครบ')

const merged = mergeStagedPlan({ title: draft.title, characters: d.cast, shots: draft.shots.map((s) => ({ sec: 5, scene: s.scene, say: s.say })) }, [{ shots: [...d.shots.values()] }])
const { production } = buildProduction({ ...merged.raw, art: d.art }, req, 14, undefined, true)
ok((production.story as any).art?.box && (production.story as any).shots[1].art?.id === 'box', 'SVG ไปถึง story ของเอนจิน')
const again = buildProduction(production.plan, req, 4).production
ok((again.story as any).art?.box && (again.story as any).shots[1].art?.id === 'box', 'บันทึกซ้ำแล้ว SVG ไม่หาย')
ok(production.meta.model === SCRIPT_MODEL && production.meta.assistantModel === ART_MODEL, 'meta ระบุโมเดลใหม่')

// งบ
const sm = scriptMessages(req, 'ก'.repeat(600)), am = artMessages(req, draft.characters, draft.shots, 'y4')
const sMax = allot(SCRIPT_MODEL, GENERATE_BUDGET - 280, messagesChars(sm), 1600, 700)
ok(sMax >= 700, `GLM-5.3 ได้ max_tokens ${sMax} (input ประมาณ ${messagesChars(sm)} ตัวอักษร)`)
const afterScript = GENERATE_BUDGET - 280
const aMax = allot(ART_MODEL, GENERATE_BUDGET - afterScript, messagesChars(am), 4000, 600)
ok(aMax >= 600, `DeepSeek ได้ max_tokens ${aMax} แม้ GLM ใช้เต็ม (input ประมาณ ${messagesChars(am)} ตัวอักษร)`)
const qMax = allot(SCRIPT_MODEL, QUESTION_BUDGET, messagesChars(buildQuestionMessages(req)), QUESTION_MAX_TOKENS, 300)
ok(qMax >= 300, `ขั้นถามได้ max_tokens ${qMax}`)

const calls: any[] = []
const c = capAi({ async run(model, input: any) { calls.push({ model, input }); return { response: '', usage: { prompt_tokens: 500, completion_tokens: input.max_tokens } } } }, GENERATE_BUDGET)
await c.run(SCRIPT_MODEL, { messages: sm, max_tokens: sMax })
await c.run(ART_MODEL, { messages: am, max_tokens: 99999 })
ok(calls[0].input.reasoning_effort === 'low' && calls[1].input.reasoning_effort === 'none', 'ตั้งระดับการคิดถูก')
ok(c.used <= GENERATE_BUDGET && c.used >= neurons(ART_MODEL, 500, 1), `รวมไม่เกินเพดาน (${c.used.toFixed(1)} ≤ ${GENERATE_BUDGET})`)
const f = capAi({ async run() { throw new Error('requires Workers Paid') } }, 930)
await f.run(SCRIPT_MODEL, { messages: sm, max_tokens: 100 }).catch(() => {})
ok(f.used === 0, 'เรียกไม่สำเร็จ คืนงบ')
process.exit(failed ? 1 : 0)
