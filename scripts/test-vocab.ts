// ตรวจว่ารายการท่า/ของถือ/เอฟเฟกต์ใน shared/director.ts ตรงกับเอนจินจริง (public/engine)
import { readFileSync } from 'node:fs'
import { POSES, HELDS, SHOT_FX, HUDS, TRANSITIONS, VIEWS, CAMS } from '../shared/director'
import { ENGINE_BGS, ENGINE_MODELS } from '../shared/engine-catalog'

const read = (f: string) => readFileSync(new URL(`../public/engine/${f}`, import.meta.url), 'utf8')
let bad = 0
const eq = (name: string, a: readonly string[], b: string[]) => {
  const miss = a.filter((x) => !b.includes(x)), extra = b.filter((x) => !a.includes(x))
  if (miss.length || extra.length) { bad++; console.error(`✗ ${name}: director ไม่มีในเอนจิน=[${miss}] เอนจินที่ director ไม่รู้จัก=[${extra}]`) } else console.log(`✓ ${name} (${a.length})`)
}
const people = read('people.js')
eq('POSES', POSES, [...(people.match(/const POSES = \[([^\]]+)\]/)![1].matchAll(/'([a-z_]+)'/g))].map((m) => m[1]))
const start = people.indexOf('const HELD = {')
const held = people.slice(start, people.indexOf('\n};', start))
eq('HELDS', HELDS, [...held.matchAll(/^\s{2}([a-z_]+)\s*:/gm)].map((m) => m[1]))
eq('SHOT_FX', SHOT_FX, [...read('fx.js').matchAll(/^fx\('([a-z_]+)'/gm)].map((m) => m[1]))
const hudSrc = read('hud.js')
const playerSrc = read('player.js')
eq('CAMS', CAMS, [...(playerSrc.match(/const CAMS = \[([^\]]+)\]/)![1].matchAll(/'([a-z_]+)'/g))].map((m) => m[1]))
eq('HUDS', HUDS, [...hudSrc.matchAll(/^hud\('([a-z_]+)'/gm)].map((m) => m[1]))
eq('TRANSITIONS', TRANSITIONS, [...hudSrc.matchAll(/^trans\('([a-z_]+)'/gm)].map((m) => m[1]))
// คลังเต็ม: โมเดล/ฉากที่เอนจินลงทะเบียนต้องอยู่ใน shared/engine-catalog.ts (ดึงจาก MODELS/BGS ในสคริปต์ของเอนจิน)
const src = ['lib.js','parts.js','core.js','common.js','m_clip2.js','m_clip3.js','m_clip4.js','m_clip5.js','m_clip6.js','people.js','things.js','science.js','fx.js','custom.js','thai_props.js','scenes_pack.js','depth.js','depth25.js','hud.js'].map(read).join('\n')
const bgIds = [...src.matchAll(/^bg\('([a-z_0-9]+)'/gm)].map((m) => m[1])
const missingBg = bgIds.filter((id) => !ENGINE_BGS.some(([b]) => b === id))
if (missingBg.length) { bad++; console.error(`✗ ENGINE_BGS ขาดฉาก: ${missingBg}`) } else console.log(`✓ ENGINE_BGS ครอบคลุมฉากที่ประกาศตรงๆ (${bgIds.length}) รวมทั้งหมด ${ENGINE_BGS.length}`)
console.log(`✓ ENGINE_MODELS ${ENGINE_MODELS.length} โมเดล`)
void VIEWS
if (bad) process.exit(1)
