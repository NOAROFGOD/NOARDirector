import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'

// First-party NOAR production notes. These are authored references, not a claim to
// contain the missing upstream huashu-art-motion repository.
const root = resolve('skills/noar-visual-production/references')
const output = resolve('public/brain/skill.json')
const files = [
  'animation-grammar/y4_storytime.md',
  'animation-grammar/y1_kurzgesagt.md',
  'animation-grammar/y2_vox.md',
  'animation-grammar/y3_whiteboard.md',
  'animation-grammar/t2_keynote_ui.md',
  'animation-grammar/t3_finance_chart.md',
  'animation-grammar/y6_presenter_explainer.md',
  'camera-language.md',
]
const pack = {}
for (const relative of files) {
  const path = resolve(root, relative)
  try { pack[`references/${relative}`] = await readFile(path, 'utf8') }
  catch { throw new Error(`Required NOAR skill reference is missing: ${path}`) }
}
await mkdir(dirname(output), { recursive: true })
await writeFile(output, JSON.stringify(pack))
console.log(`Built NOAR Visual Production Skill Pack: ${files.length} references, ${Buffer.byteLength(JSON.stringify(pack))} bytes`)
