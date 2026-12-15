const assert = { ok(v: unknown, m = 'assertion failed') { if (!v) throw new Error(m) } }
import { auditAudioTracks } from '../src/audio/quality'
const samples = new Float32Array(48_000).fill(0.2)
const buffer: any = { duration: 1, sampleRate: 48000, numberOfChannels: 1, getChannelData: () => samples }
const production: any = { meta: { duration: 5 } }
const clean = auditAudioTracks({ voice: [{ id: 'v1', start: 0.25, buffer }], music: [], sfx: [], ambience: [] }, production)
assert.ok(clean.voiceTracks === 1 && clean.peak > 0.19, 'audio sample metrics are calculated')
const bad = auditAudioTracks({ voice: [], music: [], sfx: [], ambience: [] }, production)
assert.ok(bad.issues.some(x => x.code === 'audio.no_voice_tracks'), 'missing voice tracks are flagged')
console.log('Audio quality tests passed')
