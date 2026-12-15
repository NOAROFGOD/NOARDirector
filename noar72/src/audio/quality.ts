import type { Production } from '../../shared/director'
import type { Tracks } from './engine'

export interface AudioQualityIssue {
  code: string
  severity: 'warning' | 'info'
  message: string
  recommendation: string
}
export interface AudioQualityReport {
  score: number
  voiceTracks: number
  duration: number
  peak: number
  rms: number
  clippedRatio: number
  silentRatio: number
  issues: AudioQualityIssue[]
}

/** Browser-side deterministic audio inspection. It samples decoded buffers; it is not a speech recognizer. */
export function auditAudioTracks(tracks: Tracks, production: Production): AudioQualityReport {
  const issues: AudioQualityIssue[] = []
  const add = (code: string, message: string, recommendation: string, severity: AudioQualityIssue['severity'] = 'warning') =>
    issues.push({ code, severity, message, recommendation })
  const voices = Array.isArray(tracks?.voice) ? tracks.voice : []
  let peak = 0, sumSq = 0, samples = 0, clipped = 0, silent = 0, duration = 0
  for (const [index, track] of voices.entries()) {
    const buffer = track?.buffer
    if (!buffer || !Number.isFinite(track.start) || track.start < 0) {
      add('audio.track_invalid', `Voice track ${index + 1} มีข้อมูลไม่สมบูรณ์`, 'โหลดเสียงใหม่และตรวจตำแหน่งเริ่มต้น')
      continue
    }
    duration = Math.max(duration, track.start + buffer.duration)
    if (buffer.sampleRate < 22050) add('audio.sample_rate_low', `Voice track ${index + 1} มี sample rate ${buffer.sampleRate} Hz`, 'ใช้ไฟล์เสียงต้นฉบับที่มีคุณภาพสูงกว่า 22.05 kHz', 'info')
    const channels = Math.max(1, buffer.numberOfChannels)
    for (let ch = 0; ch < channels; ch++) {
      const data = buffer.getChannelData(ch)
      const stride = Math.max(1, Math.floor(data.length / 120_000))
      for (let i = 0; i < data.length; i += stride) {
        const v = Math.abs(data[i])
        if (!Number.isFinite(v)) continue
        peak = Math.max(peak, v)
        sumSq += v * v
        samples++
        if (v >= 0.999) clipped++
        if (v < 0.0008) silent++
      }
    }
  }
  const rms = samples ? Math.sqrt(sumSq / samples) : 0
  const clippedRatio = samples ? clipped / samples : 0
  const silentRatio = samples ? silent / samples : 0
  if (!voices.length) {
    const expectsSpeech = (production.timeline ?? []).some(shot => typeof shot.say === 'string' && shot.say.trim().length > 0)
    add('audio.no_voice_tracks', expectsSpeech ? 'ยังไม่มีเสียงพากย์ที่พร้อมส่งออก' : 'โปรเจกต์นี้ไม่มีแทร็กเสียงพูด', expectsSpeech ? 'สร้างหรือโหลดเสียงพากย์ก่อนส่งออก' : 'ตรวจว่าต้องการให้วิดีโอไม่มีเสียงพูดหรือไม่', expectsSpeech ? 'warning' : 'info')
  }
  if (clippedRatio > 0.002) add('audio.clipping', `พบตัวอย่างเสียงใกล้ clipping ${(clippedRatio * 100).toFixed(2)}%`, 'ลดระดับเสียงต้นทางหรือปรับ Gain ก่อนมิกซ์')
  if (voices.length && rms < 0.006) add('audio.voice_quiet', 'ระดับเสียงพูดโดยรวมเบามาก', 'ตรวจ Gain ของเสียงพากย์และระดับ Master')
  if (voices.length && silentRatio > 0.985) add('audio.voice_silence', 'เสียงพากย์มีช่วงเงียบมากผิดปกติ', 'ตรวจไฟล์เสียงและการดาวน์โหลด/ถอดรหัส')
  if (duration > production.meta.duration + 1.5) add('audio.voice_overrun', `เสียงพากย์ยาวเกินภาพประมาณ ${(duration - production.meta.duration).toFixed(1)} วินาที`, 'ตรวจการจัดเวลาเสียงและความยาว Timeline')
  if (voices.length && voices.every(t => t.start >= production.meta.duration)) add('audio.voice_outside_timeline', 'เสียงพากย์ทั้งหมดอยู่นอกช่วง Timeline', 'ตรวจเวลาเริ่มเสียงก่อนส่งออก')
  const score = Math.max(0, Math.round(100 - issues.filter(x => x.severity === 'warning').length * 15 - issues.filter(x => x.severity === 'info').length * 3))
  return { score, voiceTracks: voices.length, duration: Number(duration.toFixed(2)), peak: Number(peak.toFixed(4)), rms: Number(rms.toFixed(4)), clippedRatio: Number(clippedRatio.toFixed(5)), silentRatio: Number(silentRatio.toFixed(4)), issues }
}
