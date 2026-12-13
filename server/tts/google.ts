import { TtsError, providerHttpError, timedFetch, wavSeconds, xml, type TtsProvider } from './types'

const NAME = 'Google Cloud TTS'
const RATE = 24000

function b64ToBuf(b64: string): ArrayBuffer {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out.buffer
}

export const google: TtsProvider = {
  id: 'google',
  missing: (env) => (env.GOOGLE_TTS_API_KEY ? [] : ['GOOGLE_TTS_API_KEY']),
  async synthesize({ voice, parts, prosody, signal }, env) {
    const lang = voice.split('-').slice(0, 2).join('-') || 'th-TH'
    const chirp = /chirp/i.test(voice) // Chirp HD ไม่รองรับ SSML และ pitch
    const input = chirp
      ? { text: parts.join(' ') }
      : { ssml: `<speak>${parts.map(xml).join(`<break time="${prosody.pauseMs}ms"/>`)}</speak>` }
    const audioConfig: Record<string, unknown> = {
      audioEncoding: 'LINEAR16', sampleRateHertz: RATE, speakingRate: Math.min(2, Math.max(0.5, prosody.rate)),
    }
    if (!chirp) audioConfig.pitch = prosody.pitch
    const res = await timedFetch(NAME, 'https://texttospeech.googleapis.com/v1/text:synthesize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': env.GOOGLE_TTS_API_KEY! },
      body: JSON.stringify({ input, voice: { languageCode: lang, name: voice }, audioConfig }),
    }, signal)
    if (!res.ok) throw providerHttpError(NAME, res.status)
    const data = (await res.json().catch(() => null)) as { audioContent?: string } | null
    if (!data?.audioContent) throw new TtsError(502, 'tts_empty', `${NAME}: ไม่ได้รับไฟล์เสียง`)
    const audio = b64ToBuf(data.audioContent)
    return { audio, mime: 'audio/wav', duration: wavSeconds(audio.byteLength, RATE) }
  },
}
