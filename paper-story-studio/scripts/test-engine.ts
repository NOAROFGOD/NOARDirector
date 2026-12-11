// ทดสอบตัวเล่นเสียงด้วย AudioContext จำลอง: npx tsx scripts/test-engine.ts
import assert from 'node:assert/strict'

const log: { kind: string; when?: number; offset?: number }[] = []
let now = 0
let stopCount = 0
let failCreate = false
class Param {
  value = 0
  setValueAtTime() { return this }; linearRampToValueAtTime() { return this }; exponentialRampToValueAtTime() { return this }
  setTargetAtTime() { return this }; cancelScheduledValues() { return this }
}
class Node {
  gain = new Param(); frequency = new Param(); detune = new Param(); Q = new Param()
  type = ''; buffer: any = null; loop = false; onended: any = null
  connect(n: any) { return n }
  start(when?: number, offset?: number) { log.push({ kind: this.buffer?.tag ?? 'osc', when, offset }) }
  stop() { stopCount++ }
  addEventListener() {}
}
class FakeCtx {
  state = 'running'; destination = {}; sampleRate = 8000
  get currentTime() { return now }
  createGain() { if (failCreate) throw new Error('boom'); return new Node() }
  createOscillator() { return new Node() }
  createBiquadFilter() { return new Node() }
  createBufferSource() { return new Node() }
  createBuffer(_c: number, n: number) { return { getChannelData: () => new Float32Array(n), tag: 'noise' } }
  async decodeAudioData(d: ArrayBuffer) { return { duration: d.byteLength / 1000, tag: 'voice' } }
  async resume() { this.state = 'running' }
  async close() {}
}
;(globalThis as any).window = { AudioContext: FakeCtx, setInterval: () => 1, clearInterval: () => {} }
const { AudioEngine } = await import('../src/audio/engine')

const voice = (start: number, dur: number) => ({ id: `v${start}`, start, buffer: { duration: dur, tag: 'voice' } as any })
const tracks = {
  voice: [voice(1, 2), voice(5, 2)],
  music: [{ start: 0, end: 10, mood: 'calm' as const }],
  sfx: [{ t: 0.5, kind: 'pop' as const, gain: 1 }, { t: 6, kind: 'whoosh' as const, gain: 1 }],
  ambience: [{ start: 0, end: 10, kind: 'birds' as const }],
}
const voices = () => log.filter((l) => l.kind === 'voice')

const e = new AudioEngine()
assert.equal(e.supported, true)
e.setTracks(tracks)
assert.equal(e.clock(), null) // ยังไม่เล่น -> ภาพใช้นาฬิกาตัวเอง

// เล่นจากต้น: เสียงพูด 2 ช่วงตามเวลาในไทม์ไลน์
now = 10
e.play(0, 1)
assert.equal(e.active, true)
let v = voices()
assert.equal(v.length, 2)
assert.ok(Math.abs(v[0].when! - (10.05 + 1)) < 1e-6 && v[0].offset === 0) // ซิงก์: 10.05 = นาฬิกา+ช่วงนำ
assert.ok(Math.abs(v[1].when! - (10.05 + 5)) < 1e-6)
assert.ok(log.length > 4) // มี SFX/บรรยากาศ/ดนตรีด้วย
// นาฬิกาเสียงเดินตามเวลาจริง และไม่ติดลบในช่วงนำ
assert.equal(e.clock(), 0)
now = 12.05
assert.ok(Math.abs(e.clock()! - 2) < 1e-6)

// กระโดดไปกลางประโยค: เล่นต่อด้วย offset ที่ถูกต้อง
log.length = 0; now = 20
e.seek(1.5)
v = voices()
assert.equal(v.length, 2)
assert.ok(Math.abs(v[0].offset! - 0.5) < 1e-6)
assert.ok(v[0].when! <= 20.06) // เริ่มทันที
assert.ok(Math.abs(v[1].when! - (20.05 + 5 - 1.5)) < 1e-6)
// กระโดดข้ามประโยคแรกทั้งหมด
log.length = 0
e.seek(4)
assert.equal(voices().length, 1)

// หยุด: หยุดทุก source และ clock กลับเป็น null
stopCount = 0
e.pause()
assert.ok(stopCount > 0)
assert.equal(e.active, false); assert.equal(e.clock(), null)
log.length = 0
e.seek(2) // ไม่ได้เล่นอยู่ -> seek ต้องไม่เริ่มเล่นเอง
assert.equal(log.length, 0)

// ความเร็ว != 1: เงียบ ไม่ใช้นาฬิกาเสียง
e.play(0, 2)
assert.equal(e.active, false); assert.equal(e.clock(), null); assert.equal(log.length, 0)

// ปิด SFX/บรรยากาศกลางเล่น -> จัดคิวใหม่
e.play(0, 1)
const before = log.length
log.length = 0
e.setMix({ master: 1, voice: 1, music: 0.3, sfx: 0.7, sfxOn: false, ambienceOn: false })
assert.equal(voices().length, 2) // เสียงพูดยังอยู่ (ถูกจัดคิวใหม่)
assert.ok(log.length < before)

// preview แยกจากตัวเล่นหลัก
log.length = 0
let ended = 0
e.preview({ duration: 1, tag: 'voice' } as any, () => ended++)
assert.equal(voices().length, 1)

// AudioContext ใช้ไม่ได้: ไม่โยน error, ภาพไม่ถูกกระทบ (clock = null), แจ้งผ่าน onError
const bad = new AudioEngine()
let msg = ''
bad.onError = (m) => (msg = m)
failCreate = true
bad.setTracks(tracks)
assert.doesNotThrow(() => bad.play(0, 1))
assert.equal(bad.clock(), null)
assert.ok(msg.length > 0)
failCreate = false
;(globalThis as any).window = { clearInterval: () => {} } // เบราว์เซอร์ไม่มี Web Audio
assert.equal(new AudioEngine().supported, false)
assert.doesNotThrow(() => new AudioEngine().play(0, 1))
await assert.rejects(new AudioEngine().decode(new ArrayBuffer(8)))
console.log('ผ่านทุกข้อ')
