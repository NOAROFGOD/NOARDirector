import { TtsError, providerHttpError, timedFetch, wavSeconds, type TtsProvider } from './types'

const NAME = 'Gemini TTS'
const RATE = 24000

/** ใส่หัว WAV ให้ PCM 16-bit mono (ถ้าได้ WAV มาแล้วใช้เลย) */
function toWav(b64: string): ArrayBuffer {
  const raw = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
  if (String.fromCharCode(...raw.subarray(0, 4)) === 'RIFF') return raw.buffer
  const out = new Uint8Array(44 + raw.length)
  const v = new DataView(out.buffer)
  const tag = (o: number, s: string) => out.set([...s].map((c) => c.charCodeAt(0)), o)
  tag(0, 'RIFF'); v.setUint32(4, 36 + raw.length, true); tag(8, 'WAVEfmt ')
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true)
  v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true)
  tag(36, 'data'); v.setUint32(40, raw.length, true); out.set(raw, 44)
  return out.buffer
}

export const gemini: TtsProvider = {
  id: 'gemini',
  missing: (env) => (env.GEMINI_API_KEY ? [] : ['GEMINI_API_KEY']),
  async synthesize({ voice, parts, signal }, env) {
    const model = env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-tts'
    const res = await timedFetch(NAME, `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY! },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: parts.join(' ') }] }],
        generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { voice } } },
      }),
    }, signal)
    if (!res.ok) throw providerHttpError(NAME, res.status)
    const data = (await res.json().catch(() => null)) as any
    const b64 = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data
    if (!b64) throw new TtsError(502, 'tts_empty', `${NAME}: ไม่ได้รับไฟล์เสียง`)
    const audio = toWav(b64)
    return { audio, mime: 'audio/wav', duration: wavSeconds(audio.byteLength, RATE) }
  },
}
