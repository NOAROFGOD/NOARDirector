// npx tsx scripts/test-art-recovery.ts — การกู้ภาพจาก DeepSeek (0 Neurons)
import assert from 'node:assert'
import { cleanSvg } from '../shared/svg-art'
import { checkVector } from '../shared/pipeline'
import { parseVectorPlan } from '../shared/vector-scenes'
const s = (box: string, extra = '') => `<svg viewBox="${box}">${extra}<circle cx="5" cy="5" r="4" fill="#fff"/></svg>`
assert(cleanSvg('<?xml version="1.0"?>' + s('0 0 60 100', '<!-- face --><title>a</title>')))
assert.equal(cleanSvg(s('0 0 60 100', '<script>1</script>')), null)
assert.equal(cleanSvg(s('0 0 60 100', '<!--x--><foreignObject></foreignObject>')), null)
const plan = (art: object) => parseVectorPlan(JSON.stringify({ shots: [{ bg: 'bg1', actors: ['a1'], cam: 'in' }], art }), 1)
assert(plan({ bg1: s('0 0 1080 1920'), a1: s('0 0 60 100') }).art.bg1)
const r = plan({ bg1: s('0 0 100 100'), a1: s('0 0 60 100') })
assert.equal(r.shots[0].bg, 'bg0'); assert.deepEqual(r.shots[0].actors, ['a1']); assert(cleanSvg(r.art.bg0))
assert.throws(() => plan({}))
const c = parseVectorPlan(JSON.stringify({ shots: [{ bg: 'bg1', sub: 'red_pill', card: { type: 'bignumber', title: '9 กิโล' } }], art: { bg1: s('0 0 108 192') } }), 1)
assert.equal(c.shots[0].sub, 'red_pill'); assert.equal(c.shots[0].card?.title, '9 กิโล')
assert.equal((checkVector(c, ['กว้าง 5 กิโล']).vector.shots[0] as any).card, undefined)
assert((checkVector(c, ['ยาว 9 กิโล']).vector.shots[0] as any).card)
console.log('PASS art recovery')
