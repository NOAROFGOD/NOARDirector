// รวมคลังความรู้เป็นไฟล์เดียว public/brain/noar-brain.json
//   ครั้งแรก:  node scripts/build-brain.mjs <noar-master.json> <noar-production-brain-v2.txt>
//   แก้การ์ด:  แก้ scripts/brain/craft-cards.txt แล้วรัน  node scripts/build-brain.mjs
import { readFileSync, writeFileSync } from 'node:fs'
const root = new URL('../', import.meta.url)
const out = new URL('public/brain/noar-brain.json', root)
const [masterPath, txtPath] = process.argv.slice(2)
const src = JSON.parse(readFileSync(masterPath ?? out, 'utf8'))

const craft = readFileSync(new URL('scripts/brain/craft-cards.txt', root), 'utf8').split('\n')
  .filter((l) => l.trim() && !l.startsWith('#'))
  .map((l) => {
    const [id, cat, name, cues, act, avoid, apply = ''] = l.split('|')
    if (!avoid) throw new Error('การ์ดผิดรูปแบบ: ' + l)
    return { id, cat, name, cues: cues === '*' ? [] : cues.split(','), do: act, avoid, apply: Object.fromEntries(apply.split(';').filter(Boolean).map((kv) => kv.split('='))) }
  })

// ส่วนของ TXT เดิมที่ไม่มีใน JSON (คำอธิบายรายหมวดของ V2) เก็บไว้เป็น doctrine จะได้ไม่มีความรู้หาย
let doctrine = src.doctrine ?? []
if (txtPath) {
  const strings = []
  const walk = (x) => (typeof x === 'string' ? strings.push(x) : x && typeof x === 'object' && Object.values(x).forEach(walk))
  walk([src.core, src.banks, src.v2])
  const known = strings.join('').replace(/\s+/g, '')
  doctrine = []
  let cur
  for (const raw of readFileSync(txtPath, 'utf8').split('\n')) {
    const l = raw.trim()
    const head = l.match(/^DOMAIN \d+ — (.+)$/)
    if (head) doctrine.push((cur = { id: `DOC${String(doctrine.length + 1).padStart(2, '0')}`, title: head[1], lines: [] }))
    else if (cur && l.length >= 25 && !/^[=\-]+$/.test(l) && !/^(Location|Shot|Object)=/.test(l) &&
      !known.includes(l.replace(/^([A-Z][A-Z _/]+:|-|•)\s*/, '').replace(/\s+/g, ''))) cur.lines.push(l)
  }
  doctrine = doctrine.filter((d) => d.lines.length).map(({ id, title, lines }) => ({ id, title, text: lines.join('\n') }))
}

const { core, banks, v2, v3, expansion } = src
const meta = {
  name: 'NOAR UNIFIED PRODUCTION BRAIN', version: '5.0', language: 'th-TH',
  counts: {
    core_sections: core.sections.length, bank_rows: Object.fromEntries(Object.entries(banks).map(([k, v]) => [k, v.length])),
    v2_entries: v2.entries.length, v3_scenarios: v3.rows.length, expansion_entries: expansion.entries.length,
    craft_cards: craft.length, doctrine: doctrine.length,
  },
}
writeFileSync(out, JSON.stringify({ meta, craft, doctrine, core, banks, v2, v3, expansion }))
console.log(JSON.stringify(meta.counts))
