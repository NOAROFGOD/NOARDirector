// แยก data/brain/noar-brain.json เป็นไฟล์เล็กใน public/brain พร้อมดัชนีคำ (รันอัตโนมัติตอน build)
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { tokenize } from '../shared/brain-v3/retrieve.js'

const root = new URL('../', import.meta.url)
const d = JSON.parse(readFileSync(new URL('data/brain/noar-brain.json', root), 'utf8'))
const out = new URL('public/brain/', root)
mkdirSync(out, { recursive: true })

const CONTRACT = new Set(['S00', 'S01', 'S19', 'S20', 'S23', 'S24'])
const SPLIT = /\s(?:เวอร์ชัน|รูปแบบ|วิธี|ตัวอย่าง)/
const clip = (s) => String(s).replace(/\s+/g, ' ').trim().slice(0, 240)

// ตัดคำครั้งเดียวตอน build: คำ -> ลำดับรายการที่มีคำนั้น
function section(list, text, slim) {
  const post = Object.create(null)
  list.forEach((x, i) => { for (const w of tokenize(text(x))) (post[w] ??= []).push(i) })
  return { rows: list.map(slim), post }
}

const seen = new Set()
const key = (e) => e.principle + '|' + e.execution.split(SPLIT)[0]
const parts = {
  base: {
    meta: d.meta,
    craft: d.craft,
    principles: section(d.core.sections.filter((s) => !CONTRACT.has(s.id)), (s) => s.title + ' ' + s.text.slice(0, 1500), (s) => ({ id: s.id, title: s.title, text: s.text })),
    doctrine: section(d.doctrine, (x) => x.title + ' ' + x.text, (x) => x),
  },
  expansion: section(
    d.expansion.entries.filter((e) => !seen.has(key(e)) && seen.add(key(e))),
    (e) => [e.trigger, e.principle, ...(e.tags || []), String(e.execution || '').slice(0, 500)].join(' '),
    (e) => ({ id: e.id, category: e.category, priority: e.priority, trigger: e.trigger, execution: clip(e.execution.split(SPLIT)[0]) }),
  ),
  banks: Object.fromEntries(Object.entries(d.banks).map(([kind, rows]) => [kind,
    section(rows, (r) => Object.values(r.tags || {}).join(' '), (r) => ({ n: r.n, tags: r.tags, body: [clip((r.body || []).join(' '))] })),
  ])),
  v2: section(d.v2.entries, (e) => [e.f.CONTEXT, e.f.DEFINITION, e.skill].join(' '),
    (e) => ({ id: e.id, skill: e.skill, f: { DEFINITION: clip([e.f.DEFINITION, e.f.AVOID].filter(Boolean).join(' ')) } })),
  v3: { data: d.v3, words: Object.fromEntries(Object.entries(d.v3.vocab).map(([f, v]) => [f, v.map((x) => [...tokenize(x)])])) },
}
for (const [name, value] of Object.entries(parts)) {
  const json = JSON.stringify(value)
  writeFileSync(new URL(name + '.json', out), json)
  console.log(name, (Buffer.byteLength(json) / 1e6).toFixed(2), 'MB')
}

// รวมเฉพาะไฟล์ของ skill ที่ระบบอ่านจริง (server/skill-reader.ts) เป็นชุดเดียวให้ Backend โหลด — ไฟล์เล็ก ไม่ต้องแยกวิเคราะห์ทั้ง skill ทุกครั้งที่สร้างบท
// ถ้าขาดไฟล์ใดให้ build ล้มทันที (แทนการเงียบแล้วตกไปใช้กฎสรุปอย่างเดียว)
const SKILL_FILES = [
  'references/镜头语言.md',
  ...['y1_kurzgesagt', 'y2_vox', 'y3_whiteboard', 'y4_storytime', 't2_keynote_ui', 't3_finance_chart', 'y6_presenter_explainer'].map((n) => `references/动画语法/${n}.md`),
]
const skillDir = new URL('skills/huashu-art-motion/', root)
const missingSkill = SKILL_FILES.filter((p) => !existsSync(new URL(encodeURI(p), skillDir)))
if (missingSkill.length) {
  console.error('skill pack ไม่ครบ ขาด:', missingSkill.join(', '))
  process.exit(1)
}
const files = Object.fromEntries(SKILL_FILES.map((f) => [f, readFileSync(new URL(encodeURI(f), skillDir), 'utf8')]))
writeFileSync(new URL('skill.json', out), JSON.stringify(files))
console.log('skill', SKILL_FILES.length, 'files', (Buffer.byteLength(JSON.stringify(files)) / 1e3).toFixed(0), 'KB')
