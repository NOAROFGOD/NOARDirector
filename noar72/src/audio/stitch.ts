// ต่อเสียงหลายท่อนให้เป็นแทร็กยาวแทร็กเดียว และส่งออกเป็นไฟล์ WAV
import { NARRATION_GAP } from '../../shared/audio'

/** ต่อ AudioBuffer ตามลำดับ เว้นช่องสั้นๆ ระหว่างท่อน (ความยาวรวมตรงกับ planNarration) คืน null ถ้าเบราว์เซอร์สร้าง AudioBuffer เองไม่ได้ */
export function stitch(buffers: AudioBuffer[], gap = NARRATION_GAP): AudioBuffer | null {
  if (!buffers.length) return null
  const sr = buffers[0].sampleRate
  const ch = Math.max(...buffers.map((b) => b.numberOfChannels))
  const gapN = Math.round(gap * sr)
  const length = buffers.reduce((a, b) => a + b.length, 0) + gapN * (buffers.length - 1)
  try {
    const out = new AudioBuffer({ length, numberOfChannels: ch, sampleRate: sr })
    let at = 0
    for (const b of buffers) {
      for (let c = 0; c < ch; c++) out.copyToChannel(b.getChannelData(Math.min(c, b.numberOfChannels - 1)), c, at)
      at += b.length + gapN
    }
    return out
  } catch {
    return null
  }
}

/** แปลง AudioBuffer เป็นไฟล์ WAV 16-bit */
export function toWavBlob(buf: AudioBuffer): Blob {
  const ch = buf.numberOfChannels
  const n = buf.length
  const out = new DataView(new ArrayBuffer(44 + n * ch * 2))
  const tag = (o: number, s: string) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)))
  tag(0, 'RIFF'); out.setUint32(4, 36 + n * ch * 2, true); tag(8, 'WAVEfmt ')
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true)
  out.setUint32(24, buf.sampleRate, true); out.setUint32(28, buf.sampleRate * ch * 2, true)
  out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true); tag(36, 'data'); out.setUint32(40, n * ch * 2, true)
  const data = Array.from({ length: ch }, (_, c) => buf.getChannelData(c))
  let o = 44
  for (let i = 0; i < n; i++)
    for (let c = 0; c < ch; c++) {
      const v = Math.max(-1, Math.min(1, data[c][i]))
      out.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true)
      o += 2
    }
  return new Blob([out.buffer], { type: 'audio/wav' })
}
