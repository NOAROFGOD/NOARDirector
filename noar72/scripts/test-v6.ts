// ทดสอบรอบแก้ภาพ v6 (0 Neurons): npx tsx scripts/test-v6.ts   (ผลลัพธ์ production ใหม่ → ถ้าใส่ OUT=ไฟล์ จะเขียนไว้ให้เปิดดูในตัวเล่น)
// fixtures/production_5.json = ผลจริงที่ภาพเละ: 4 สถานที่แต่ DeepSeek ใช้ bg1 ซ้ำให้เวทีหาเสียง, หนูบัตรถูกวาดเป็นสาวผมชมพู, คำบรรยายขาดกลางคำ
import { readFileSync, writeFileSync } from 'node:fs'
import { pickGrammar } from '../shared/skill/direction'
import { directVector } from '../shared/vector-direct'
import { buildOutputG, shotScenes, validateOutputG, fallbackVector, proceduralBg } from '../shared/pipeline'
import { applyDraft, buildVectorMessages, type VectorPlan } from '../shared/vector-scenes'
import { parseScript, scriptMessages } from '../shared/directors'
import { splitCaption } from '../shared/director'
import { thaiWrap } from '../shared/thai-break'
import { cleanSvg } from '../shared/svg-art'

let bad = 0
const fail = (m: string) => { bad++; console.error('FAIL', m) }
const ok = (c: boolean, m: string) => { if (!c) fail(m) }
const vis = (s: string) => s.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, '').length

// ── 1) คำบรรยาย: ไม่ขาดกลางคำ ไม่ทิ้งเครื่องหมายคำพูดลอยๆ ไม่ตัดชื่อ ──
const names = ['นายกล่อง', 'หนูบัตร']
const cap = (s: string) => splitCaption(s, names).split(' | ')
for (const s of ['เวทีป้ายใหญ่เขียนคำสัญญาสวยหรู นายกล่องยืนถือไมค์ยิ้มกว้าง ฝูงชนเฝ้าดู', 'แต่คำสัญญาบนป้าย เหมือนโปรโมชั่นที่ตัวเล็กเขียนว่า "มีเงื่อนไข"', 'หนูบัตรยืนถือบัตรเลือกตั้ง มองเครื่องโหวตที่มีปุ่มเขียนว่า "เปลี่ยน"']) {
  const parts = cap(s)
  ok(parts.join('').replace(/\s/g, '') === s.replace(/\s/g, ''), `คำบรรยายถูกแก้ตัวอักษร: ${s}`)
  ok(parts.every((p) => vis(p) <= 26), `ท่อนยาวเกิน: ${parts.join(' | ')}`)
  ok(!parts.some((p) => (p.match(/"/g) ?? []).length === 1) || (s.match(/"/g) ?? []).length % 2 === 1, `เครื่องหมายคำพูดขาดครึ่ง: ${parts.join(' | ')}`)
  ok(!parts.join('|').match(/นายก\|ล่อง|สวย\|หรู|หนู\|บัตร/), `ตัดกลางคำ/ชื่อ: ${parts.join(' | ')}`)
}
ok(thaiWrap('', () => true, vis, 24).length === 0, 'ข้อความว่างต้องไม่มีบรรทัด')

// ── 2) Master Director: อ่านรูปแบบ L (สถานที่) และตัดเครื่องหมายคำพูดในบท ──
const glm = [
  'T|ทดสอบ', 'C|หนูบัตร|พระเอก|species=บัตรเลือกตั้งมีหน้า;colors=ชมพู', 'C|นายกล่อง|นักการเมือง|species=มนุษย์',
  'L|L1|หน้าคูหาเลือกตั้ง|ตู้โหวต+ม่านฟ้า+ป้ายลูกศร|ฟ้าอ่อน แสงเช้า|คิวคนยืนรอ',
  'L|L2|เวทีหาเสียง|เวทียกพื้น+ป้ายใหญ่+ไมค์|แดงทอง ไฟส่องหน้า|ฝูงชนหันหน้าเข้าเวที',
  'L|L3|ตรอกบ้านคน|บ้านไม้+สายไฟ+ซักผ้า|เขียวอมเหลือง แสงบ่าย|คนนั่งหน้าบ้าน',
  'S|L1|หนูบัตรยืนหน้าตู้โหวต ปุ่มเขียนว่า "เปลี่ยน"', 'S|L2|นายกล่องถือไมค์ ยิ้มกว้าง', 'S|L2|ป้ายสัญญาเต็มเวที', 'S|L3|คนในตรอกมองมือถือ', 'S|หน้าคูหาเลือกตั้ง|กลับมาที่เดิม',
]
const d = parseScript(glm.join('\n'))
ok(!!d.locations && d.locations.length === 3 && d.locations[1].name === 'เวทีหาเสียง', `ไม่อ่าน L: ${JSON.stringify(d.locations)}`)
ok(d.shots.map((s) => s.scene).join() === 'หน้าคูหาเลือกตั้ง,เวทีหาเสียง,เวทีหาเสียง,ตรอกบ้านคน,หน้าคูหาเลือกตั้ง', `รหัส L ไม่ถูกแปลงเป็นชื่อ: ${d.shots.map((s) => s.scene)}`)
ok(!d.shots.some((s) => /["“”]/.test(s.say)), 'บทพากย์ยังมีเครื่องหมายคำพูด')
const g = buildOutputG({ title: 't', genre: 'other', locations: d.locations }, d.characters, d.shots)
ok(g.g3g4.map((s) => s.bg).join() === 'bg1,bg2,bg2,bg3,bg1', `bg ต่อช็อตผิด: ${g.g3g4.map((s) => s.bg)}`)
ok(!!g.g1.locations && g.g1.locations.length === 3 && !!g.g1.locations[1].mustShow?.includes("ป้ายใหญ่") && !!g.g1.locations[1].people?.includes("ฝูงชน"), 'G1.locations ไม่มีรายละเอียดสถานที่')
ok(shotScenes(g)[3].bg === 'bg3', 'shotScenes ผิด')
const prompt = scriptMessages({ topic: 'x', genre: 'other', brief: 'สัญลักษณ์/ภาพประกอบ' } as any)[0].content
ok(/L\|L1/.test(prompt) && /สัญลักษณ์/.test(prompt) && /species ของ หนูบัตร/.test(prompt), 'Master Director prompt ขาดกฎสถานที่/สัญลักษณ์')
const dmsg = buildVectorMessages(g)[0].content
ok(/G1\.locations/.test(dmsg) && /copy it exactly/.test(dmsg), 'prompt DeepSeek ไม่บังคับ bg ตามสถานที่')
// สถานที่เดียวทั้งเรื่องต้องเตือน
const one = buildOutputG({ title: 't', genre: 'other' }, [], Array.from({ length: 12 }, (_, i) => ({ scene: 'ห้องเดียว', say: `บรรทัด ${i}` })))
ok(validateOutputG(one, Array.from({ length: 12 }, (_, i) => ({ scene: 'ห้องเดียว', say: `บรรทัด ${i}` }))).warnings.some((w) => w.includes('สถานที่แค่')), 'ไม่เตือนสถานที่เดียว')

// ── 3) พื้นหลังสำรอง: แต่ละสถานที่ต่างกัน และผ่านด่านตรวจ SVG ──
const f1 = proceduralBg('เวทีหาเสียง', 1), f2 = proceduralBg('ตรอกบ้านคน', 2)
ok(f1 !== f2 && cleanSvg(f1, 100000) !== null && cleanSvg(f2, 100000) !== null, 'พื้นหลังสำรองซ้ำกันหรือไม่ผ่านการตรวจ SVG')
const fb = fallbackVector(5, shotScenes(g))
ok(new Set(fb.shots.map((s) => s.bg)).size === 3 && Object.keys(fb.art).length >= 3, 'fallbackVector ไม่แยกสถานที่')

// ── 4) production_5: ซ่อมด้วยโค้ดจากผลเดิมของ DeepSeek (ไม่เรียก AI) ──
const p = JSON.parse(readFileSync('scripts/fixtures/production_5.json', 'utf8'))
const lines: string[] = p.timeline.map((t: any) => t.say)
const pkg = p.directorPackage
const script = p.directorPackage.g3g4.map((s: any, i: number) => ({ scene: s.scene, say: lines[i], assets: s.assets }))
const og = buildOutputG({ title: p.plan.title, genre: 'other' }, pkg.g2, script)
const scenes = shotScenes(og)
ok(new Set(scenes.map((s) => s.bg)).size === 4, `production_5 ต้องได้ 4 พื้นหลัง ได้ ${new Set(scenes.map((s) => s.bg)).size}`)
const fixed = applyDraft(p.vector as VectorPlan, [], scenes)
ok(fixed.shots.every((s, i) => s.bg === scenes[i].bg && fixed.art[s.bg]), 'applyDraft ไม่บังคับ bg ตามสถานที่')
ok(fixed.shots[2].bg !== fixed.shots[0].bg, 'เวทีหาเสียงยังใช้พื้นหลังเดียวกับคูหา')
const out = directVector(fixed, pickGrammar(`${p.meta.topic} ${lines.join(' ')}`, p.meta.genre), lines)
const run = (id: string, i: number) => out.vector.shots.slice(i, i + 3).every((s) => s.actors.includes(id))
ok(out.vector.shots.every((_, i) => !['a1', 'a11', 'a12', 'a13', 'a2', 'a21', 'a22'].some((id) => i + 2 < out.vector.shots.length && run(id, i))), 'ยังมีตัวละครท่าเดิมซ้ำเกิน 2 ช็อตติด')
ok(out.vector.shots.every((s, i) => !(s.card && ['bubble', 'text'].includes(s.card.type) && (s.card.type === 'bubble' || !s.card.items?.length) && lines[i].replace(/\s/g, '').includes(s.card.title.replace(/\s/g, '')))), 'ยังมีการ์ดที่ซ้ำคำบรรยาย')
console.log('production_5 → ฉาก', [...new Set(out.vector.shots.map((s) => s.bg))].join(), '| ปรับ', out.changes.length, 'จุด |', out.changes.filter((c) => c.field === 'actors' || c.field === 'card').map((c) => `#${c.n} ${c.field}=${c.to}`).join(', '))
if (process.env.OUT) {
  const next = { ...p, vector: out.vector }
  next.story = { ...p.story, shots: p.story.shots.map((s: any, i: number) => ({ ...s, say: splitCaption(lines[i], names) })) }
  writeFileSync(process.env.OUT, JSON.stringify(next))
}
if (bad) { console.error(`\n${bad} FAIL`); process.exit(1) }
console.log('ALL PASS')
