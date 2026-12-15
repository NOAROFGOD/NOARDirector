const assert = {
  ok(value: unknown, message = 'assertion failed') { if (!value) throw new Error(message) },
  equal(a: unknown, b: unknown, message = 'assertion failed') { if (a !== b) throw new Error(`${message}: expected ${String(b)}, got ${String(a)}`) },
}
import { auditAdvancedProduction, buildCharacterDna, compareCharacterDna } from '../shared/advanced-audit'
import { auditProduction, visualReviewSignature } from '../shared/production-audit'

const shape = (color: string, n = 18) => `<svg viewBox="0 0 60 100">${Array.from({ length: n }, (_, i) => `<path d="M${i} 0L${i + 1} 1" fill="${color}"/>`).join('')}</svg>`
const base: any = {
  schema: 'noar.production/1',
  meta: { topic: 'test', genre: 'other', voice: 'male', music: 'none', brand: '', duration: 8, width: 1080, height: 1920 },
  plan: { title: 'test', hook: 'hook', tone: 'calm', caption: '', hashtags: [], characters: [], shots: [] },
  characters: [{ model: 'person1', name: 'A', role: 'lead' }], scenes: [], story: {},
  timeline: [
    { id: 's1', start: 0, end: 2, sec: 2, scene: 'room', bg: 'bg1', items: [], view: 'mid', cam: 'still', pose: 'stand', mood: 'calm', speaker: 'narrator', say: 'A short line.' },
    { id: 's2', start: 2, end: 4, sec: 2, scene: 'room', bg: 'bg1', items: [], view: 'mid', cam: 'still', pose: 'stand', mood: 'calm', speaker: 'narrator', say: 'Another short line.' },
    { id: 's3', start: 4, end: 6, sec: 2, scene: 'room', bg: 'bg1', items: [], view: 'mid', cam: 'still', pose: 'stand', mood: 'calm', speaker: 'narrator', say: 'Third short line.' },
    { id: 's4', start: 6, end: 8, sec: 2, scene: 'room', bg: 'bg1', items: [], view: 'mid', cam: 'still', pose: 'stand', mood: 'calm', speaker: 'narrator', say: 'Fourth short line.' },
  ],
  vector: { art: { a1: shape('#123456'), a11: shape('#123456'), bg1: '<svg viewBox="0 0 108 192"></svg>' }, shots: Array.from({ length: 4 }, () => ({ bg: 'bg1', actors: ['a1'], cam: 'still' })) },
}

const dna = buildCharacterDna(base.vector.art)
assert.equal(dna.length, 1, 'character poses are grouped into one DNA profile')
assert.equal(dna[0].assets, 2, 'all character assets are included')
assert.equal(compareCharacterDna(base.vector.art, { ...base.vector.art, a11: shape('#ff0000') }).length > 0, true, 'major palette drift is rejected')
assert.equal(compareCharacterDna(base.vector.art, { ...base.vector.art, a11: shape('#123456', 22) }).length, 0, 'detail count can vary without identity drift')

const issues = auditAdvancedProduction(base)
assert.ok(issues.some(x => x.code === 'motion.static_run'), 'long static runs are detected')
const audited = auditProduction(base)
assert.ok(audited.issues.some(x => x.code === 'motion.static_run'), 'advanced audit is integrated into production audit')

const changedSameLength = JSON.parse(JSON.stringify(base))
changedSameLength.vector.art.a1 = shape('#abcdef')
assert.ok(visualReviewSignature(base) !== visualReviewSignature(changedSameLength), 'freshness token detects same-length SVG edits')
const changedCharacter = JSON.parse(JSON.stringify(base))
changedCharacter.characters[0].name = 'B'
assert.ok(visualReviewSignature(base) !== visualReviewSignature(changedCharacter), 'freshness token detects Character Bible edits')
console.log('Advanced production audit tests passed')
