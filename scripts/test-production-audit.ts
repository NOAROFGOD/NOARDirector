const assert = {
  ok(value: unknown, message = "assertion failed") { if (!value) throw new Error(message) },
  equal(a: unknown, b: unknown, message = "assertion failed") { if (a !== b) throw new Error(`${message}: expected ${String(b)}, got ${String(a)}`) },
}
import { auditProduction, visualReviewSignature } from '../shared/production-audit'
import { cleanSvg } from '../shared/svg-art'

const shapes = Array.from({ length: 20 }, (_, i) => `<rect x="${i}" y="${i}" width="2" height="2" fill="#334455"/>`).join('')
const svg = `<svg viewBox="0 0 108 192">${shapes}</svg>`
const base: any = {
  schema: 'noar.production/1',
  meta: { topic: 'test', genre: 'other', voice: 'male', music: 'none', brand: '', duration: 5, width: 1080, height: 1920 },
  plan: { title: 'test', hook: 'hook', tone: 'calm', caption: '', hashtags: [], characters: [], shots: [{ sec: 5, scene: 'scene', bg: 'bg1', items: [], view: 'wide', cam: 'still', mood: 'calm', speaker: 'narrator', say: 'A sufficiently long narration line.' }] },
  characters: [],
  scenes: [],
  timeline: [{ id: 's1', start: 0, end: 5, sec: 5, scene: 'scene', bg: 'bg1', items: [], view: 'wide', cam: 'still', mood: 'calm', speaker: 'narrator', say: 'A sufficiently long narration line.' }],
  story: {},
  vector: { art: { bg1: svg }, shots: [{ bg: 'bg1', actors: [], cam: 'still' }] },
}

assert.ok(cleanSvg(svg, 100_000), 'valid SVG survives sanitizer')
assert.equal(cleanSvg('<svg viewBox="0 0 108 192"><script>alert(1)</script></svg>', 100_000), null, 'script tags are rejected')
assert.equal(cleanSvg('<svg viewBox="0 0 108 192"><rect x="NaN" y="0" width="1" height="1"/></svg>', 100_000)?.includes('NaN'), false, 'non-finite geometry is stripped')

base.timeline[0].cam = 'push'
base.plan.shots[0].cam = 'push'
const clean = auditProduction(base)
assert.ok(!clean.issues.some(x => x.code === 'timeline.invalid_camera'), 'valid plan camera values are accepted')
assert.equal(clean.status, 'PASS', `valid production passes: ${JSON.stringify(clean.issues)}`)
assert.equal(clean.metrics.vectorCoverage, 100)
assert.equal(visualReviewSignature(base), visualReviewSignature(JSON.parse(JSON.stringify(base))), 'freshness signature is stable across serialization')
const edited = JSON.parse(JSON.stringify(base)); edited.plan.shots[0].say = 'Edited narration.'
assert.ok(visualReviewSignature(base) !== visualReviewSignature(edited), 'freshness signature detects unsaved edits')

const overlap = JSON.parse(JSON.stringify(base))
overlap.timeline.push({ ...overlap.timeline[0], id: 's2', start: 4, end: 6, say: 'A different line for the next scene.' })
overlap.plan.shots.push({ ...overlap.plan.shots[0], sec: 2, say: 'A different line for the next scene.' })
overlap.vector.shots.push({ bg: 'bg1', actors: [], cam: 'still' })
overlap.meta.duration = 6
const overlapAudit = auditProduction(overlap)
assert.ok(overlapAudit.issues.some(x => x.code === 'timeline.overlap'), 'overlap is detected')

const invalid = JSON.parse(JSON.stringify(base))
invalid.vector.art.bg1 = '<svg viewBox="0 0 108 192"><script>alert(1)</script></svg>'
const invalidAudit = auditProduction(invalid)
assert.equal(invalidAudit.status, 'BLOCKED')
assert.ok(invalidAudit.issues.some(x => x.code === 'asset.invalid_svg'))

console.log('Production audit tests passed')
