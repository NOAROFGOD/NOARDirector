// Run with a TypeScript runner: verifies Director tags, OUTPUT G v2, and truncated VectorPlan recovery.
import { readFileSync } from 'node:fs'
import { parseScript } from '../shared/directors'
import { buildOutputG, outputGText, validateOutputG } from '../shared/pipeline'
import { parseVectorPlan } from '../shared/vector-scenes'

const fixture = JSON.parse(readFileSync(new URL('./fixtures/production_3.json', import.meta.url), 'utf8'))
const assert = (ok: unknown, message: string) => { if (!ok) throw new Error(message) }

const draft = parseScript([
  'T|ทดสอบระบบ',
  'D|STORY|วัยรุ่น|ลึกลับ|Cinematic Vector|REF-RURAL|กรม,ทอง|แสงจันทร์จากซ้าย|slow push|Hook,Climax|ค่อยๆ เร่ง|twist',
  'C|โนอาห์|ผู้เล่า|species=คน;age=22;gender=ชาย;body=ผอม;height=สูง;face=เรียว;hair=ดำ;outfit=เสื้อคลุม;accessories=ไฟฉาย;colors=กรม,ทอง;personality=ช่างสังเกต;expressions=สงสัย,ตกใจ;movement=ระวังตัว;silhouette=ผอมสูง',
  'S|ป่า|เกิดอะไรขึ้นในป่า',
  'V|1|เดินถอยหลัง|walk|กลัว|in|ตัวละครด้านขวา|แสงจันทร์จากซ้าย|เกิดอะไรขึ้น|เกิดอะไรขึ้น|1.5',
  'M|mystery|90|D|minor|intro,build,climax,ending|wind,night_insects|whoosh,hit|ลดเพลงใต้เสียงพากย์',
].join('\n'))
assert(draft.direction?.mode === 'STORY', 'D direction parse')
assert(draft.characters[0]?.hair === 'ดำ', 'Character Bible parse')
assert(draft.shots[0]?.action === 'เดินถอยหลัง', 'G4 shot direction parse')
assert(draft.soundDesign?.bpm === 90, 'G5 sound design parse')

const g = buildOutputG({
  title: draft.title, genre: 'other', mode: draft.direction!.mode,
  targetAudience: draft.direction!.targetAudience, emotionalDirection: draft.direction!.emotionalDirection,
  visualStyle: draft.direction!.visualStyle, stylePreset: draft.direction!.stylePreset,
  colorPalette: draft.direction!.colorPalette, lightingDirection: draft.direction!.lightingDirection,
  cameraLanguage: draft.direction!.cameraLanguage, narrativeStructure: draft.direction!.narrativeStructure,
  pacingStrategy: draft.direction!.pacingStrategy, endingType: draft.direction!.endingType,
  soundDesign: draft.soundDesign,
}, draft.characters, draft.shots)
assert(g.version === 2 && !!g.g3 && !!g.g4, 'OUTPUT G v2 sections')
assert(validateOutputG(g, draft.shots).status !== 'BLOCKED', 'OUTPUT G narration integrity')
assert(g.g2[0].hair === 'ดำ' && g.g5?.bpm === 90, 'G2/G5 data carried')
assert(outputGText(g).includes('G6'), 'producer prompt includes G6')

const valid = parseVectorPlan(JSON.stringify({
  shots: [{ bg: 'bg1', actors: ['a1', 'p1'], cam: 'in' }],
  art: { bg1: fixture.vector.art.bg1, a1: fixture.vector.art.a1, p1: fixture.vector.art.a4 },
}), 1)
assert(valid.shots[0].actors.join(',') === 'a1,p1', 'valid VectorPlan parse')

const truncated = `{"shots":[{"bg":"bg1","actors":["a1"],"cam":"in"}],"art":{"bg1":${JSON.stringify(fixture.vector.art.bg1)},"a1":${JSON.stringify(fixture.vector.art.a1)},"a2":"<svg`
const recovered = parseVectorPlan(truncated, 1)
assert(!!recovered.art.bg1 && !!recovered.art.a1 && recovered.shots[0].actors[0] === 'a1', 'truncated response recovery')

console.log('PASS Director D/C/S/V/M parsing')
console.log('PASS OUTPUT G v2 and narration integrity')
console.log('PASS valid VectorPlan parsing')
console.log('PASS truncated VectorPlan recovery')
