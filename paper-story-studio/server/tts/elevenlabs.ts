import { TtsError, cbrSeconds, providerHttpError, timedFetch, type TtsProvider } from './types'

const NAME = 'ElevenLabs'

export const elevenlabs: TtsProvider = {
  id: 'elevenlabs',
  missing: (env) => (env.ELEVENLABS_API_KEY ? [] : ['ELEVENLABS_API_KEY']),
  async synthesize({ voice, parts, prosody, signal }, env) {
    if (!/^[A-Za-z0-9]{10,40}$/.test(voice)) throw new TtsError(400, 'bad_request', `${NAME}: รหัสเสียงไม่ถูกต้อง`)
    // ElevenLabs ไม่มี pitch: ใช้ stability/style ควบคุมอารมณ์ และ speed (รองรับ 0.7–1.2)
    const settings = {
      stability: Math.min(1, Math.max(0, 0.75 - 0.5 * prosody.energy)),
      similarity_boost: 0.75,
      style: Math.min(1, prosody.energy * 0.6),
      use_speaker_boost: true,
      speed: Math.min(1.2, Math.max(0.7, prosody.rate)),
    }
    const res = await timedFetch(NAME, `https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_64`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'xi-api-key': env.ELEVENLABS_API_KEY!, Accept: 'audio/mpeg' },
      body: JSON.stringify({ text: parts.join(' … '), model_id: env.ELEVENLABS_MODEL || 'eleven_multilingual_v2', voice_settings: settings }),
    }, signal)
    if (!res.ok) throw providerHttpError(NAME, res.status)
    const audio = await res.arrayBuffer()
    if (audio.byteLength < 200) throw new TtsError(502, 'tts_empty', `${NAME}: ไม่ได้รับไฟล์เสียง`)
    return { audio, mime: 'audio/mpeg', duration: cbrSeconds(audio.byteLength, 64) }
  },
}
