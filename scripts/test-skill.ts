// ทดสอบด่านกฎของ skill โดยไม่เสีย Neurons: npx tsx scripts/test-skill.ts
import { GRAMMARS, pickGrammar, skillLint, skillRepair } from '../shared/skill/direction'
import type { Plan, PlanShot } from '../shared/director'
import { readSkill } from '../server/skill-reader'
import { vectorGrammarGuide } from '../shared/vector-direct'
import { existsSync, readFileSync } from 'node:fs'

const fail = (m: string): never => { console.error('FAIL', m); process.exit(1) }
const expectPick = (text: string, genre: string, id: string) => { const g = pickGrammar(text, genre).id; if (g !== id) fail(`pickGrammar(${text}) = ${g}, want ${id}`) }
expectPick('ทำไมคนไทยเป็นหนี้บัตรเครดิต ตัวเลขน่ากลัว', 'other', 't3_finance')
expectPick('คดีปริศนาห้องปิดตาย หลักฐานหาย', 'history', 'y2_vox')
expectPick('7 วิธีหนีแฟน ตลก', 'other', 'y4_storytime')
expectPick('ถ้าโลกไม่มีดวงจันทร์จะเป็นอย่างไร', 'whatif', 'y1_kurzgesagt')

const mk = (i: number): PlanShot => ({ sec: 4, scene: 's', bg: 'village_day', items: ['a'], view: 'mid', cam: 'push', mood: 'calm', speaker: 'narrator', say: `ประโยคที่ ${i}` })
const shots = Array.from({ length: 20 }, (_, i) => mk(i))
shots[0].card = { title: 'หัวข้อ', lines: ['x'] }
shots[19].card = { title: 'สรุป', lines: ['y'] }
for (const i of [3, 4, 5, 6, 9, 12, 13, 14]) shots[i].card = { title: `c${i}`, lines: ['1'] }
shots[7].mood = 'shock'
const plan = { title: 't', hook: 'h', tone: '', caption: '', hashtags: [], characters: [], shots } as Plan
const say = shots.map((s) => s.say).join('|')

for (const g of GRAMMARS) {
  const out = skillRepair(plan, g)
  const left = skillLint(out.plan, g).issues
  if (left.length) fail(`${g.id}: ยังเหลือปัญหา ${left.join('; ')}`)
  if (out.plan.shots.map((s) => s.say).join('|') !== say) fail(`${g.id}: แก้บทพูด!`)
  if (out.plan.shots[0].card || out.plan.shots[19].card) fail(`${g.id}: ช็อตแรก/สุดท้ายยังเป็นการ์ด`)
  if (out.plan.shots.some((s) => s.card && s.cam !== 'still' && s.cam !== 'drift')) fail(`${g.id}: การ์ดกล้องเคลื่อน`)
  console.log('ok', g.id, `fixes=${out.changes.length}`)
}

// อ่าน NOAR skill pack ที่ build จาก source references — ทุกไวยากรณ์ต้องได้ทั้งไฟล์ไวยากรณ์และภาษากล้อง
const skillJson = new URL('../public/brain/skill.json', import.meta.url)
if (existsSync(skillJson)) {
  const files = JSON.parse(readFileSync(skillJson, 'utf8'))
  for (const g of GRAMMARS) {
    const r = readSkill(files, g)
    if (r.used.length !== 2) fail(`${g.id}: อ่าน skill ได้ ${r.used.length}/2 ไฟล์`)
    if (!r.text.includes('กล้องต้องมีหน้าที่เล่าเรื่อง') || !r.text.includes('ผู้ชมควรมองอะไร')) fail(`${g.id}: skill ไม่มีหลักการภาพ/ภาษากล้อง`)
    const guide = vectorGrammarGuide(g, 20, r.text)
    if (!guide.includes('PRODUCTION SKILL REFERENCES') || !guide.includes(g.name)) fail(`${g.id}: ไม่ได้แนบ Skill เข้า SVG prompt`)
    if (/highlight\.rect|\.\.\.$/m.test(r.text)) fail(`${g.id}: มีข้อความที่ไม่เกี่ยวข้องหรือถูกตัดกลางประโยค`)
  }
  console.log('ok skill-reader')
} else fail('ไม่พบ public/brain/skill.json — ต้อง build NOAR skill pack ก่อนทดสอบ')
