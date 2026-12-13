// ทดสอบด่านกำกับเวกเตอร์ + ตรวจหัวข้อ (0 Neurons): npx tsx scripts/test-vector.ts
// fixtures/production_3.json = ผลจริงจากการเรนเดอร์ที่ทุกช็อตเป็น mid/drift ฉากเดียว ตัวละครเดิมซ้ำ
import { readFileSync } from 'node:fs'
import { pickGrammar, GRAMMARS } from '../shared/skill/direction'
import { directVector, dedupeArt, vectorStats, isPropArt, isBlankHud } from '../shared/vector-direct'
import { topicCoverage, topicTerms } from '../shared/pipeline'
import { parseVectorPlan, type VectorPlan } from '../shared/vector-scenes'

let bad = 0
const fail = (m: string) => { bad++; console.error('FAIL', m) }
const ok = (c: boolean, m: string) => { if (!c) fail(m) }

const p = JSON.parse(readFileSync(new URL('./fixtures/production_3.json', import.meta.url), 'utf8'))
const lines: string[] = p.plan.shots.map((s: any) => s.say)
const PUSH = ['in', 'close']

for (const g of GRAMMARS) {
  const before = vectorStats(p.vector)
  const out = directVector(p.vector as VectorPlan, g, lines)
  const v = out.vector, n = v.shots.length, st = vectorStats(v)
  ok(st.pushes <= Math.max(1, Math.ceil(n * g.pushMax)), `${g.id}: push ${st.pushes} เกินสัดส่วน`)
  ok(v.shots.every((s, i) => i === 0 || !(PUSH.includes(s.cam) && PUSH.includes(v.shots[i - 1].cam))), `${g.id}: push ติดกัน`)
  ok(v.shots.every((s, i) => i < 2 || !(s.cam === v.shots[i - 1].cam && s.cam === v.shots[i - 2].cam && s.cam !== 'still' && !(g.lateralFree && (s.cam === 'left' || s.cam === 'right')))), `${g.id}: กล้องซ้ำ 3 ช็อต`)
  ok(v.shots.filter((s) => s.cam === 'shake').length <= Math.max(1, Math.ceil(n / 8)), `${g.id}: shake เกิน`)
  ok(!PUSH.includes(v.shots[n - 1].cam), `${g.id}: จบด้วย push`)
  ok(st.labels <= Math.ceil(n * 0.45) && v.shots.every((s, i) => !(s.label && v.shots[i + 1]?.label)), `${g.id}: label เกินหรือติดกัน`)
  ok(v.shots.every((s) => !s.at || s.at.every((x) => x > 0 && x < 1)), `${g.id}: ตำแหน่งตัวละครนอกกรอบ`)
  ok(v.shots.every((s) => [s.bg, ...s.actors, s.fx, s.hud].filter(Boolean).every((id) => v.art[id!])), `${g.id}: อ้าง SVG ที่ไม่มี`)
  ok(st.artItems < before.artItems, `${g.id}: ไม่ได้รวม SVG ซ้ำ (${before.artItems} → ${st.artItems})`)
  ok(JSON.stringify(v.shots.map((s) => s.say)) === JSON.stringify(p.vector.shots.map((s: any) => s.say)), `${g.id}: แตะบทพูด`)
  const again = directVector(v, g, lines)
  ok(again.changes.length === 0, `${g.id}: ไม่ idempotent (${again.changes.length} การแก้ซ้ำ)`)
  console.log(`ok ${g.id} fixes=${out.changes.length} push ${before.pushes}→${st.pushes} labels ${before.labels}→${st.labels} art ${before.artItems}→${st.artItems}`)
}

// เลือกไวยากรณ์สำหรับเรื่องจริงใน fixture
ok(pickGrammar(`${p.meta.topic} ${lines.join(' ')}`, p.meta.genre).id === 'y2_vox', 'history ต้องได้ y2_vox')

// ทุกช็อตเป็น "in" (ภาพสำรอง fallbackVector) ต้องถูกแก้ให้มีไปมีกลับ
const fb: VectorPlan = { art: { bg1: p.vector.art.bg1 }, shots: Array.from({ length: 12 }, () => ({ bg: 'bg1', actors: [], cam: 'in' })) }
const fbOut = directVector(fb, GRAMMARS[0], Array(12).fill(''))
ok(vectorStats(fbOut.vector).pushes <= Math.ceil(12 * GRAMMARS[0].pushMax), 'fallback ทั้งเรื่อง in ต้องถูกลด push')

// dedupe: อ้างอิงถูกย้ายไป id แรก
const dd = dedupeArt({ art: { hud1: '<svg a/>', hud2: '<svg a/>', bg1: '<svg b/>' }, shots: [{ bg: 'bg1', actors: [], cam: 'in', hud: 'hud2' }] })
ok(dd.vector.shots[0].hud === 'hud1' && !dd.vector.art.hud2 && dd.merged === 1, 'dedupeArt ผิด')

// หัวข้อ: fixture ไม่เอ่ย "อเมริกา" เลย → ต้องเตือน; ถ้าบทเอ่ยแล้วต้องไม่เตือน; สงคราม ครอบคลุม สงครามโลก
const w = topicCoverage(p.meta.topic, lines)
ok(w.length === 1 && w[0].includes('อเมริกา') && !w[0].includes('สงครามโลก'), `topicCoverage ผิด: ${JSON.stringify(w)}`)
ok(topicCoverage(p.meta.topic, [...lines, 'ถ้าอเมริกาแพ้จริง']).length === 0, 'topicCoverage เตือนทั้งที่บทเอ่ยหัวข้อแล้ว')
ok(!topicTerms('ถ้าอเมริกาแพ้สงครามโลกครั้งที่2').some((t) => /\d/.test(t)), 'topicTerms มีตัวเลข')

// ของประกอบ / กล่องเปล่า / ระยะภาพ / ป้ายซ้ำ
ok(!isPropArt('a1', p.vector.art.a1) && isPropArt('a4', p.vector.art.a4) && isPropArt('p1', '<svg><path/></svg>'), 'แยกตัวละครกับของผิด')
ok(isBlankHud(p.vector.art.hud1) && !isBlankHud(p.vector.art.bg1), 'ตรวจ HUD เปล่าผิด')
const d3 = directVector(p.vector as VectorPlan, GRAMMARS[0], lines).vector.shots
ok(d3.every((s) => !s.hud), 'HUD เปล่ายังอยู่')
ok(d3.every((s, i) => i === 0 || !s.label || !lines[i].replace(/\s/g, '').includes(s.label.replace(/\s/g, ''))), 'label ซ้ำคำบรรยาย')
ok(new Set(d3.map((s) => s.size)).size === 3, 'ฉากเดียวทั้งเรื่องต้องสลับระยะภาพ')
const parsed = parseVectorPlan(JSON.stringify({ shots: [{ bg: 'bg1', actors: ['a1', 'p1'], cam: 'in' }], art: { bg1: p.vector.art.bg1, a1: p.vector.art.a1, p1: p.vector.art.a4 } }), 1)
ok(parsed.shots[0].actors.join() === 'a1,p1', `parser ทิ้งของ p#: ${parsed.shots[0].actors}`)

console.log(bad ? `FAILED ${bad}` : 'ALL PASS')
process.exit(bad ? 1 : 0)
