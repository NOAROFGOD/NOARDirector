// วิเคราะห์เสียงพากย์ (PART 7): RMS → ช่วงพูด/ช่วงเงียบ → ขอบช็อต
export const FRAME = 0.02, MIN_PAUSE = 0.22, SNAP = 1.2

export function rmsEnvelope(samples: Float32Array, sampleRate: number): number[] {
  const n = Math.max(1, Math.round(sampleRate * FRAME)), out: number[] = []
  for (let i = 0; i < samples.length; i += n) {
    let sum = 0
    const end = Math.min(samples.length, i + n)
    for (let j = i; j < end; j++) sum += samples[j] * samples[j]
    out.push(Math.sqrt(sum / (end - i)))
  }
  return out
}

/** เกณฑ์ปรับตามระดับเสียงของไฟล์ / คืน null ถ้าทั้งไฟล์เงียบ */
export function findSpeech(env: number[]) {
  const s = [...env].sort((a, b) => a - b), peak = s[Math.floor(s.length * 0.95)] ?? 0
  if (peak < 0.001) return null
  const floor = s[Math.floor(s.length * 0.1)]
  const th = Math.min(peak * 0.5, floor + (peak - floor) * 0.12)
  const first = env.findIndex((v) => v > th)
  let last = env.length - 1
  while (last > first && env[last] <= th) last--
  if (first < 0) return null
  const pauses: { start: number; end: number }[] = []
  for (let i = first, q = -1; i <= last; i++) {
    if (env[i] <= th) { if (q < 0) q = i }
    else if (q >= 0) { if ((i - q) * FRAME >= MIN_PAUSE - 1e-9) pauses.push({ start: q * FRAME, end: i * FRAME }); q = -1 }
  }
  return { start: first * FRAME, end: (last + 1) * FRAME, pauses }
}

export const textWeight = (s: string) => [...s].reduce((a, c) => a + (c === '\n' || c === '.' ? 6 : c === ' ' || c === ',' ? 3 : 1), 0)

/** เวลาเริ่มของแต่ละช็อต: กระจายตามน้ำหนักข้อความ แล้ว snap เข้าช่วงเงียบ ±1.2 วิ (ช่วงยาวและใกล้ได้ก่อน) */
export function shotStarts(lines: string[], speech: NonNullable<ReturnType<typeof findSpeech>>): number[] {
  const w = lines.map(textWeight), total = w.reduce((a, b) => a + b, 0) || 1
  const starts = [speech.start]
  let acc = 0
  for (let i = 0; i < lines.length - 1; i++) {
    acc += w[i]
    const t = speech.start + ((speech.end - speech.start) * acc) / total
    const best = speech.pauses
      .filter((p) => Math.abs(p.end - t) <= SNAP && p.end > starts[i])
      .sort((a, b) => (b.end - b.start - Math.abs(b.end - t) * 0.3) - (a.end - a.start - Math.abs(a.end - t) * 0.3))[0]
    starts.push(Math.max(starts[i], best?.end ?? t))
  }
  return starts
}
