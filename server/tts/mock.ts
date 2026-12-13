import { estimateSeconds } from '../../shared/audio'
import type { TtsProvider } from './types'

// Provider ทดสอบ: สร้างเสียงบี๊บ WAV ความยาวตามข้อความ ไม่เสียเงิน (เปิดด้วย TTS_ALLOW_MOCK=1 เท่านั้น)
const RATE = 16000
export const mock: TtsProvider = {
  id: 'mock',
  missing: (env) => (env.TTS_ALLOW_MOCK === '1' ? [] : ['TTS_ALLOW_MOCK']),
  async synthesize({ voice, parts, prosody }) {
    const dur = estimateSeconds(parts, prosody.rate, prosody.pauseMs)
    const n = Math.floor(dur * RATE)
    const base = (voice === 'high' ? 330 : 140) * 2 ** (prosody.pitch / 12)
    const buf = new ArrayBuffer(44 + n * 2)
    const v = new DataView(buf)
    const tag = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)))
    tag(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); tag(8, 'WAVEfmt ')
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true)
    v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true)
    tag(36, 'data'); v.setUint32(40, n * 2, true)
    for (let i = 0; i < n; i++) {
      const t = i / RATE
      const syll = Math.max(0, Math.sin(t * Math.PI * 2 * 4.5)) // จังหวะพยางค์
      v.setInt16(44 + i * 2, Math.sin(t * Math.PI * 2 * base) * syll * 6000, true)
    }
    return { audio: buf, mime: 'audio/wav', duration: dur }
  },
}
