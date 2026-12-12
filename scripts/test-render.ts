// ทดสอบตัวห่อ MP4 + ตัวควบคุมงาน (รันด้วย Node ไม่ต้องใช้เบราว์เซอร์): npx tsx scripts/test-render.ts
import assert from 'node:assert/strict'
import { inspectMp4, layoutMp4, type ChunkMeta } from '../src/render/mp4'
import { Cancelled, Control, fileNameFor } from '../src/render/renderer'

const FPS = 24
const segFrames = 48
const total = 240 // 10 วินาที
const avcC = Uint8Array.from([1, 0x4d, 0, 0x20, 0xff, 0xe1, 0, 4, 0x67, 0x4d, 0, 0x20, 1, 0, 2, 0x68, 0xee])
const asc = Uint8Array.from([0x11, 0x90])
const chunks: ChunkMeta[] = []
let ai = 0
const aPackets = Math.ceil((10 * 48000 + 1024) / 1024)
for (let s = 0; s < total / segFrames; s++) {
  chunks.push({ track: 0, samples: Array.from({ length: segFrames }, (_, i) => ({ size: 1000 + i, dur: 1000, key: i === 0 })) })
  const until = (s + 1) * 2
  const take: { size: number; dur: number; key: boolean }[] = []
  while (ai < aPackets && (ai * 1024) / 48000 < (s === total / segFrames - 1 ? Infinity : until)) { take.push({ size: 300, dur: 1024, key: true }); ai++ }
  chunks.push({ track: 1, samples: take })
}
const lay = layoutMp4({ width: 720, height: 1280, fps: FPS, avcC, aac: asc, sampleRate: 48000, channels: 2, audioDelay: 1024 }, chunks)
const buf = new ArrayBuffer(lay.head.length)
new Uint8Array(buf).set(lay.head)
const info = inspectMp4(buf)
assert.equal(info.moovFirst, true, 'moov ต้องอยู่หน้าไฟล์ (faststart)')
assert.equal(info.tracks.length, 2)
const [v, a] = info.tracks
assert.equal(v.handler, 'vide'); assert.equal(a.handler, 'soun')
assert.equal(v.samples, total); assert.equal(v.seconds, 10)
assert.equal(a.samples, aPackets); assert.equal(a.timescale, 48000)
assert.equal(a.mediaTime, 1024, 'edit list ต้องตัด priming')
assert.equal(a.editMs, 10000, 'edit list ตรึงความยาวเสียงเท่าวิดีโอ')
assert.ok(Math.abs(info.movieSeconds - 10) < 1e-9)
assert.equal(v.sizes + a.sizes, lay.mdatBytes, 'ตารางขนาดตัวอย่างต้องรวมเท่าข้อมูล')
assert.equal(v.firstOffset, lay.head.length, 'chunk แรกต้องอยู่ถัดจากหัว mdat')
console.log('mp4 layout ok:', lay.head.length, 'bytes of header,', lay.mdatBytes, 'bytes of media')

// ชื่อไฟล์
assert.equal(fileNameFor('ถ้าดวงจันทร์หายไป!'), 'ถ้าดวงจันทร์หายไป.mp4')
assert.equal(fileNameFor('///'), 'noar-video.mp4')

// หยุด / ทำต่อ / ยกเลิก
const run = async () => {
  const c = new Control()
  let n = 0
  c.setPaused(true)
  const p = (async () => { for (;;) { await c.gate(); n++; await new Promise((r) => setTimeout(r, 1)) } })()
  await new Promise((r) => setTimeout(r, 30))
  assert.equal(n, 0, 'หยุดอยู่ต้องไม่ทำงาน')
  c.setPaused(false)
  await new Promise((r) => setTimeout(r, 30))
  assert.ok(n > 5, 'ทำต่อแล้วต้องเดิน')
  c.cancel()
  await assert.rejects(p, Cancelled)
  const d = new Control()
  d.setPaused(true)
  const q = d.gate()
  d.cancel()
  await assert.rejects(q, Cancelled) // ยกเลิกขณะหยุดอยู่ต้องไม่ค้าง
  console.log('control ok')
}
run().then(() => console.log('ALL PASS'))
