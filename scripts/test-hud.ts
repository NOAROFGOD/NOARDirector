import assert from 'node:assert/strict'
import { normalizePlan, buildProduction } from '../shared/director'
import { toEngine } from '../src/engine/adapter'
import { capFx, polishPlan } from '../shared/brain-v3/direct'
const shot = (say: string, extra: any) => ({ say, sec: 5, scene: 'a', bg: 'field_day', items: ['man'], view: 'mid', cam: 'push', mood: 'calm', ...extra })
const raw = { title: 't', characters: [], shots: [
  shot('พลังเหลือ 20 เปอร์เซ็นต์', { hudType: 'stat', hudText: 'พลังกาย', hudValue: 20, trans: 'black', fx: ['impact'] }),
  shot('เขาเดินต่อไป', { hudType: 'stat', hudText: 'พลังกาย', hudValue: 55, trans: 'bogus' }),
  shot('ภารกิจเริ่มแล้ว', { hudType: 'quest', hudText: 'ช่วยคน 999 คน' }),
] }
const { plan } = normalizePlan(raw, 1, '', true, 'ai')
assert.deepEqual(plan.shots[0].hud, { type: 'stat', text: 'พลังกาย', value: 20 })
assert.equal(plan.shots[0].trans, 'black')
assert.deepEqual(plan.shots[1].hud, { type: 'stat', text: 'พลังกาย' }) // ตัวเลขที่บทไม่ได้บอกถูกตัด
assert.equal(plan.shots[1].trans, undefined)
assert.equal(plan.shots[2].hud, undefined) // ตัวเลขแต่ง -> ตัดทั้ง HUD
assert.deepEqual(normalizePlan(plan, 1).plan.shots[0].hud, plan.shots[0].hud) // บันทึกแล้วเปิดใหม่ไม่หาย
const user = normalizePlan(raw, 1, '', true, 'user').plan
assert.equal(user.shots[1].hud, undefined) // บทผู้ใช้: ไม่เพิ่มข้อความที่ไม่มีในบท
const { production } = buildProduction(raw, { source: 'ai', brief: '', voice: 'female', music: 'auto' } as any, 1)
const e = toEngine(production, { models: [{ id: 'man', kind: 'person', solemn: false }], bgs: [{ id: 'field_day' }] })
assert.equal((e.story.shots[0] as any).hud.type, 'stat')
assert.equal((e.story.shots[0] as any).trans, 'black')
assert.equal((e.story.shots[0] as any).light, undefined)
const litRaw = { title: 'light', characters: [], shots: [shot('แสงย้อนส่องผ่านฝุ่น', { light: 0.6 })] }
const lit = buildProduction(litRaw, { source: 'ai', brief: '', voice: 'female', music: 'auto' } as any, 1).production
const litEngine = toEngine(lit, { models: [{ id: 'man', kind: 'person', solemn: false }], bgs: [{ id: 'field_day' }] })
assert.equal((litEngine.story.shots[0] as any).light, 0.6)
const cinematic = { title: 'camera', hook: 'hook', tone: 'ตลก', caption: '', hashtags: [], characters: [], shots: Array.from({ length: 10 }, (_, i) => ({ ...shot(`เหตุการณ์ ${i}`, {}), scene: `scene-${Math.floor(i / 3)}`, bg: `bg-${Math.floor(i / 3)}` })) } as any
const polished = polishPlan(cinematic).plan
assert.ok(polished.shots.some((s: any) => ['up', 'down', 'shake', 'push', 'pull', 'left', 'right'].includes(s.cam)))
const capped = capFx({ shots: Array.from({ length: 10 }, () => ({ fx: ['vignette'] })) })
assert.ok(capped.shots.filter((s) => s.fx?.length).length <= 5)
console.log('hud/trans pipeline ok')
