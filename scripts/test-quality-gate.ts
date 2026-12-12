import assert from 'node:assert/strict'
import { buildProduction, readAiResponse, reviewPlan, validateRendererCompatibility, type Plan } from '../shared/director'
import { buildContinuityContext } from '../server/autonomy'
import { applyScriptPatch } from '../server/brain-v3'
import { repairPlan } from '../shared/brain-v3/direct'

const shots = Array.from({ length: 8 }, (_, i) => ({
  sec: 4, scene: `scene-${i}`, bg: i === 0 ? 'kitchen_night' : 'village_night',
  items: i === 0 ? ['modern_man', 'car'] : ['modern_man'],
  view: 'mid' as const, cam: 'drift' as const, mood: 'calm', speaker: 'narrator',
  say: i === 0 ? 'เขาหยิบโทรศัพท์ขึ้นมาดูแล้ววิ่งไปขึ้นรถ' : `เหตุการณ์ต่อเนื่องช็อตที่ ${i + 1}`,
  intent: `ภาพเฉพาะช็อต ${i + 1}`,
  ...(i === 0 ? { hold: 'phone' as const } : {}),
}))
const plan = { title: 'quality test', hook: 'hook', tone: '', caption: '', hashtags: [], characters: [{ model: 'modern_man', name: 'ชาย', role: '' }], shots } as Plan
const repaired = repairPlan(plan).plan
assert.ok(!repaired.shots[0].items.includes('smartphone'))
assert.ok(reviewPlan(repaired).visual.some((x) => x.includes('ยานพาหนะอยู่ในฉากภายในอาคาร')))
const req = { topic: 'ทดสอบระบบ', genre: 'other' as const, voice: 'male' as const, music: 'auto', brand: '' }
const production = buildProduction(repaired, req, 1).production
const firstPerson = production.story.shots[0].items.find((x: any) => x && typeof x === 'object' && x.m === 'modern_man') as any
assert.equal(firstPerson.hold, 'phone')
assert.equal(readAiResponse({ response: 'prefix ```json\n{"ok":true,}\n``` suffix' }) && (readAiResponse({ response: 'prefix ```json\n{"ok":true,}\n``` suffix' }) as any).ok, true)
console.log('Quality Gate unit checks passed')

// Full quality coverage: story hook/ending, dialogue, pacing, camera, continuity, HUD/FX and timing.
const comprehensive = {
  ...plan,
  title: '',
  hook: '',
  shots: shots.map((s, i) => ({
    ...s,
    sec: i === 0 ? 1 : 25,
    say: i === 0 ? 'วันนี้เราจะมาดูกัน' : 'เหตุการณ์เดิมซ้ำซ้ำในเรื่องเดิมที่ยังไม่มีข้อมูลใหม่และไม่มีการเปลี่ยนแปลงของสถานการณ์'.repeat(2),
    scene: 'same_scene', bg: 'village_night', view: 'mid' as const, cam: 'still' as const,
    mood: 'calm', intent: '', action: '',
    ...(i < 3 ? { hud: { type: 'warning' as const, text: 'ระวัง' } } : {}),
    ...(i < 7 ? { fx: ['flash'] as any } : {}),
  })),
} as Plan
const comprehensiveIssues = reviewPlan(comprehensive).visual.join(' | ')
for (const expected of ['ชื่อเรื่อง', 'Hook', 'บทพูดยาวเกิน', 'ระยะเวลาช็อต', 'มุมกล้อง', 'HUD', 'FX']) {
  assert.ok(comprehensiveIssues.includes(expected), `Expected comprehensive QA to flag: ${expected}`)
}
console.log('Comprehensive quality coverage checks passed')

const rendererOk = validateRendererCompatibility(repaired)
assert.equal(rendererOk.errors.length, 0, `Expected valid renderer catalog: ${rendererOk.errors.join(' | ')}`)
const invalidRenderer = validateRendererCompatibility({
  ...repaired,
  shots: [{ ...repaired.shots[0], bg: 'not_a_real_background', items: ['not_a_real_asset'], pose: 'teleport' } as any],
} as Plan)
assert.ok(invalidRenderer.errors.some(x => x.includes('background')))
assert.ok(invalidRenderer.errors.some(x => x.includes('item')))
assert.ok(invalidRenderer.errors.some(x => x.includes('pose')))
const continuity = buildContinuityContext(repaired)
assert.ok(continuity.includes('CAST LOCK'))
assert.ok(continuity.includes('SCENE ORDER'))
console.log('Renderer Reality Check and Story Continuity checks passed')
const scriptBase = { title: 'ชื่อเดิม', hook: 'ฮุกเดิม', ending: 'question', shots: [{ say: 'เขาเปิดประตูแล้วพบแสงสว่าง' }, { say: 'ทุกคนจึงรีบเดินออกมา' }] }
const scriptPatched = applyScriptPatch(scriptBase, { title: 'ชื่อใหม่', shots: [{ n: 1, say: 'เขาผลักประตูออก แล้วพบว่าทุกคนรออยู่ด้านนอก' }] }, new Set([1]), 'ทดสอบ')
assert.equal(scriptPatched.script.title, 'ชื่อใหม่')
assert.equal(scriptPatched.script.shots.length, 2)
assert.equal(scriptPatched.script.shots[1].say, scriptBase.shots[1].say)
assert.equal(scriptPatched.changed[0], 1)
console.log('Iterative Script Revision safety checks passed')
