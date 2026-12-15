import { TtsError, cbrSeconds, providerHttpError, timedFetch, xml, type TtsProvider } from './types'

const NAME = 'Azure Speech'
const pct = (rate: number) => `${rate >= 1 ? '+' : ''}${Math.round((rate - 1) * 100)}%`
const st = (p: number) => `${p >= 0 ? '+' : ''}${p}st`

export const azure: TtsProvider = {
  id: 'azure',
  missing: (env) => [!env.AZURE_SPEECH_KEY && 'AZURE_SPEECH_KEY', !env.AZURE_SPEECH_REGION && 'AZURE_SPEECH_REGION'].filter(Boolean) as string[],
  async synthesize({ voice, parts, prosody, signal }, env) {
    const region = env.AZURE_SPEECH_REGION!
    if (!/^[a-z0-9-]{3,30}$/.test(region)) throw new TtsError(503, 'tts_not_configured', `${NAME}: AZURE_SPEECH_REGION ไม่ถูกต้อง`)
    const lang = voice.split('-').slice(0, 2).join('-') || 'th-TH'
    const body = parts.map(xml).join(`<break time="${prosody.pauseMs}ms"/>`)
    // th-TH ไม่รองรับ express-as style จึงใช้ rate/pitch + จังหวะหยุดพักสื่ออารมณ์
    const ssml =
      `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${xml(lang)}">` +
      `<voice name="${xml(voice)}"><prosody rate="${pct(prosody.rate)}" pitch="${st(prosody.pitch)}">${body}</prosody></voice></speak>`
    const res = await timedFetch(NAME, `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': env.AZURE_SPEECH_KEY!,
        'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
        'User-Agent': 'noar-studio',
      },
      body: ssml,
    }, signal)
    if (!res.ok) throw providerHttpError(NAME, res.status)
    const audio = await res.arrayBuffer()
    if (audio.byteLength < 200) throw new TtsError(502, 'tts_empty', `${NAME}: ไม่ได้รับไฟล์เสียง`)
    return { audio, mime: 'audio/mpeg', duration: cbrSeconds(audio.byteLength, 48) }
  },
}
