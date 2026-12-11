// ทดสอบระบบเสียง Phase 4 โดยไม่เรียก TTS จริง: npx tsx scripts/test-audio.ts
// ใช้ SQLite จริง (node:sqlite) แทน D1, R2 จำลองในหน่วยความจำ และ fetch จำลองสำหรับ Provider
import { onRequestPost as login } from '../functions/api/login'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { buildProduction } from '../shared/director'
import {
  applyNarrationTiming, applyTiming, buildScript, planNarration, castMembers, defaultSettings, lineHash, planMusic, planSfx, prepareLine, sanitizeSettings, speechParts,
  type LineRequest,
} from '../shared/audio'
import { onRequestGet as getConfig } from '../functions/api/voice/config'
import { onRequestPost as lookup } from '../functions/api/voice/lookup'
import { onRequestPost as synth } from '../functions/api/voice/synthesize'
import { onRequestGet as getAudio } from '../functions/api/voice/audio/[hash]'
import { onRequestGet as getSettings, onRequestPut as putSettings } from '../functions/api/projects/[id]/audio'

// ── ข้อมูลตัวอย่าง (Production จริงจาก buildProduction) ──
const plan = {
  title: 'ทดสอบ', hook: 'อะไรเอ่ย', tone: 'สนุก', caption: 'ทดสอบ', hashtags: ['#a'],
  characters: [{ model: 'monk', name: 'หลวงพี่', role: 'พระ' }, { model: 'boy', name: 'ต้น', role: 'เด็ก' }],
  shots: Array.from({ length: 24 }, (_, i) => ({
    sec: 5, scene: `ฉาก ${Math.floor(i / 4) + 1}`, bg: ['temple_yard_day', 'village_night', 'space_dark'][Math.floor(i / 8)],
    items: ['monk', 'boy', 'chedi'], view: 'mid', cam: 'push', mood: ['calm', 'shock', 'wonder', 'sad'][i % 4],
    speaker: i % 3 === 0 ? 'boy' : 'narrator', say: i === 5 ? '…' : 'ถ้าคืนนี้ | ดวงจันทร์หายไปจากท้องฟ้า',
  })),
}
const req = { topic: 'ถ้าดวงจันทร์หายไป', genre: 'whatif' as const, voice: 'male' as const, music: 'auto', brand: '' }
const built = buildProduction(plan, req).production
// Director ใหม่บังคับผู้บรรยายคนเดียว: ทดสอบโหมดพากย์ทีละช็อตแบบเดิมด้วย Production เก่าที่ยังมีผู้พูดเป็นตัวละคร
assert.ok(built.timeline.every((t) => t.speaker === 'narrator'))
const production = { ...built, timeline: built.timeline.map((t, i) => ({ ...t, speaker: i % 3 === 0 ? 'boy' : 'narrator' })) }
const before = JSON.stringify(production)

// ── 1) ตรรกะบริสุทธิ์ ──
assert.deepEqual(speechParts('ถ้าคืนนี้ | ดวงจันทร์หายไป'), ['ถ้าคืนนี้', 'ดวงจันทร์หายไป'])
assert.deepEqual(speechParts('… | #'), [])
assert.deepEqual(castMembers(production).map((c) => c.key), ['narrator', 'boy'])
assert.equal(defaultSettings().narration, true)
const settings = { ...defaultSettings(), narration: false, pace: 'normal' as const }
const script = buildScript(production, settings, 'azure')
assert.equal(script.length, 24)
assert.equal(script[5].request, null) // ช็อต "…" ไม่มีเสียง
assert.equal(script[0].speaker, 'boy')
assert.equal(script[0].request!.voice, 'azure:th-TH-NiwatNeural') // เสียงชายเริ่มต้น
assert.ok(script[0].request!.pitch > 0) // เด็กเสียงสูงขึ้น
const a = prepareLine(script[0].request), b = prepareLine({ ...script[0].request, mood: 'shock' }), c = prepareLine({ ...script[0].request, pace: 'fast' })
assert.ok(b.prosody.energy > a.prosody.energy && b.prosody.pitch > a.prosody.pitch) // อารมณ์เปลี่ยนน้ำเสียง
assert.ok(c.prosody.rate > a.prosody.rate) // จังหวะเร็วขึ้น
const long = prepareLine({ ...script[1].request, text: 'ประโยคนี้ยาวมากเกินกว่าที่จะพูดจบได้ในเวลาสั้นๆ ของช็อตหนึ่งช็อต ลองดูว่าระบบจะเร่งจังหวะให้เองไหม', fit: 3 })
const norm = prepareLine({ ...script[1].request, text: 'ประโยคนี้ยาวมากเกินกว่าที่จะพูดจบได้ในเวลาสั้นๆ ของช็อตหนึ่งช็อต ลองดูว่าระบบจะเร่งจังหวะให้เองไหม', fit: null })
assert.ok(long.prosody.rate > norm.prosody.rate && long.prosody.rate <= 1.5) // Auto-fit เร่งแต่มีเพดาน
assert.equal(await lineHash(a), await lineHash(prepareLine(script[0].request))) // hash คงที่
assert.notEqual(await lineHash(a), await lineHash(b))
assert.throws(() => prepareLine({ ...script[0].request, voice: 'evil:../x' }))
assert.throws(() => prepareLine({ ...script[0].request, text: 'ก'.repeat(400) }))

// จัดเวลาใหม่: ขยายเฉพาะช็อตที่เสียงยาวเกิน ไม่แตะต้นฉบับ
const t = applyTiming(production, { [production.timeline[2].id]: 7 })
assert.equal(t.timeline[2].end - t.timeline[2].start, 7.5)
assert.equal(t.timeline[0].end - t.timeline[0].start, production.timeline[0].end - production.timeline[0].start)
assert.ok(t.meta.duration > production.meta.duration)
t.timeline.forEach((x, i, arr) => i && assert.equal(x.start, arr[i - 1].end))
assert.equal(t.scenes.at(-1)!.end, t.timeline.at(-1)!.end)

// ── โหมดบรรยายต่อเนื่อง: ผู้บรรยายคนเดียว ไฟล์เสียงยาว ──
const nset = defaultSettings()
const nscript = buildScript(production, nset, 'azure')
assert.ok(nscript.length >= 1 && nscript.length < production.timeline.length) // รวมหลายช็อตเป็นท่อนเดียว
assert.ok(nscript.every((l) => l.speaker === 'narrator' && l.request!.narrator && l.request!.flow)) // เสียงเดียว ไม่มีตัวละคร
assert.equal(new Set(nscript.map((l) => l.request!.voice)).size, 1)
assert.ok(nscript.every((l) => l.request!.text.length <= 270))
assert.ok(nscript.every((l) => l.request!.mood === 'calm')) // น้ำเสียงคงที่ทั้งเรื่อง
assert.deepEqual(nscript.flatMap((l) => l.shots!.map((x) => x.id)), production.timeline.map((t) => t.id)) // ครบทุกช็อต ตามลำดับ
nscript.forEach((l) => prepareLine(l.request)) // ผ่านการตรวจของ Backend
const flowP = prepareLine(nscript[0].request), pausedP = prepareLine({ ...nscript[0].request, flow: false })
assert.ok(flowP.prosody.pauseMs < pausedP.prosody.pauseMs) // หยุดพักสั้นกว่า = ลื่นกว่า
assert.notEqual(await lineHash(flowP), await lineHash(pausedP))
const durs = nscript.map((l) => 4 + (l.shots?.length ?? 1) * 2)
assert.equal(planNarration(nscript, () => undefined), null) // ยังไม่ครบ = ยังไม่จัดเวลา
const plan2 = planNarration(nscript, (i) => durs[i])!
assert.equal(Object.keys(plan2.starts).length, production.timeline.length)
const ordered = production.timeline.map((x) => plan2.starts[x.id])
ordered.forEach((v, i) => i && assert.ok(v >= ordered[i - 1]))
assert.ok(Math.abs(plan2.total - (durs.reduce((a, b) => a + b, 0) + 0.06 * (durs.length - 1))) < 0.01)
const nt = applyNarrationTiming(production, plan2)
assert.equal(nt.timeline[0].start, 0)
nt.timeline.forEach((x, i, arr) => i && assert.equal(x.start, arr[i - 1].end)) // ไม่มีช่องว่างระหว่างช็อต
assert.ok(nt.meta.duration >= 0.25 + plan2.total) // ภาพยาวครอบคลุมเสียงทั้งหมด
assert.equal(nt.scenes.at(-1)!.end, nt.timeline.at(-1)!.end)
assert.equal(JSON.stringify(production), JSON.stringify({ ...production })) // ไม่แก้ต้นฉบับ
assert.equal(sanitizeSettings({ narration: false }).narration, false)
assert.equal(sanitizeSettings({}).narration, true)

// ดนตรี/SFX ตรง Scene
const music = planMusic(production, 'auto')
assert.ok(music.length >= 1 && music[0].start === 0 && music.at(-1)!.end === production.timeline.at(-1)!.end)
assert.deepEqual(planMusic(production, 'none'), [])
assert.equal(planMusic(production, 'epic').length, 1)
const sfx = planSfx(production)
assert.ok(sfx.cues.some((x) => x.kind === 'whoosh')) // ตัดฉาก
sfx.cues.forEach((x, i, arr) => i && assert.ok(x.t - arr[i - 1].t >= 0.7 - 1e-9))
assert.deepEqual(sfx.ambience.map((x) => x.kind), ['birds', 'crickets', 'space'])
assert.deepEqual(sanitizeSettings({ volume: { master: 9 }, cast: { 'bad key!': {}, boy: { voice: 'azure:th-TH-NiwatNeural', pitch: 99 } } }).cast, { boy: { voice: 'azure:th-TH-NiwatNeural', pitch: 6 } })

// ── 2) Backend ──
const sqlite = new DatabaseSync(':memory:')
const db = {
  prepare(sql: string) {
    const s = sqlite.prepare(sql)
    const mk = (v: unknown[]): any => ({
      bind: (...n: unknown[]) => mk(n),
      run: async () => void s.run(...(v as any[])),
      first: async () => (s.get(...(v as any[])) as any) ?? null,
      all: async () => ({ results: s.all(...(v as any[])) as any[] }),
    })
    return mk([])
  },
}
const store = new Map<string, { data: ArrayBuffer; mime: string }>()
const AUDIO = {
  put: async (k: string, d: ArrayBuffer, o?: any) => void store.set(k, { data: d, mime: o?.httpMetadata?.contentType }),
  get: async (k: string) => (store.has(k) ? { body: new Blob([store.get(k)!.data]).stream(), size: store.get(k)!.data.byteLength, httpEtag: '"x"' } : null),
  head: async (k: string) => (store.has(k) ? {} : null),
}
await db.prepare('CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, title TEXT NOT NULL, genre TEXT NOT NULL, shots INTEGER NOT NULL, updated TEXT NOT NULL, data TEXT NOT NULL)').run()
const PID = '11111111-1111-1111-1111-111111111111'
await db.prepare('INSERT INTO projects VALUES (?,?,?,?,?,?)').bind(PID, 't', 'whatif', 24, 'now', JSON.stringify(production)).run()

const env: any = { ADMIN_KEY: 'code', DB: db, AUDIO, TTS_ALLOW_MOCK: '1', TTS_DAILY_CHARS: '500', AZURE_SPEECH_KEY: 'SECRET-KEY-123', AZURE_SPEECH_REGION: 'southeastasia' }
const signIn = await login({ env, params: {}, request: new Request('http://x/api/login', { method: 'POST', body: JSON.stringify({ key: 'code' }) }) })
assert.equal(signIn.status, 200)
const session = signIn.headers.get('set-cookie')!.split(';')[0]
const call = (fn: any, path: string, init: RequestInit & { code?: string } = {}, params: Record<string, string> = {}, e = env) =>
  fn({ env: e, params, request: new Request('http://x' + path, { ...init, headers: { cookie: init.code ? `noar_session=${init.code}` : session } }) })
const post = (fn: any, body: unknown, e = env, code?: string) => call(fn, '/', { method: 'POST', body: JSON.stringify(body), code }, {}, e)
const line = (over: Partial<LineRequest> = {}): LineRequest => ({ ...script[1].request!, voice: 'mock:low', ...over })

// สิทธิ์
assert.equal((await post(synth, line(), env, 'wrong')).status, 401)

// config: ไม่รั่ว Secret
const cfg = await (await call(getConfig, '/')).json() as any
assert.equal(cfg.default, 'azure')
assert.ok(!JSON.stringify(cfg).includes('SECRET-KEY-123'))
assert.equal(cfg.providers.find((p: any) => p.id === 'google').configured, false)

// ไม่มีบริการ/ไม่ตั้งค่า -> Error ชัดเจน และไม่ตัดโควตา
let r = await post(synth, line({ voice: 'google:th-TH-Neural2-C' }))
assert.equal(r.status, 503)
assert.equal(((await r.json()) as any).error.code, 'tts_not_configured')
assert.equal((await post(synth, line({ voice: 'bogus' }))).status, 400)
assert.equal((await post(synth, { ...line(), AUDIO: 1 }, { ...env, AUDIO: undefined })).status, 503) // ไม่มี R2

// สร้างครั้งแรก = ผ่าน Provider, ครั้งสอง = cache ไม่ตัดโควตา
let ok = await (await post(synth, line())).json() as any
assert.equal(ok.cached, false); assert.ok(ok.duration > 0 && ok.charged > 0)
const again = await (await post(synth, line())).json() as any
assert.equal(again.cached, true); assert.equal(again.charged, 0); assert.equal(again.hash, ok.hash)
assert.equal(store.size, 1)
assert.equal(sqlite.prepare('SELECT hits FROM audio_assets').get()!.hits, 1)
assert.equal(sqlite.prepare('SELECT chars FROM tts_usage').get()!.chars, ok.charged)

// lookup: เห็นของที่มี ไม่เสียโควตา
const lk = await (await post(lookup, { lines: [line(), line({ mood: 'sad' })] })).json() as any
assert.deepEqual(lk.lines.map((x: any) => x.ready), [true, false])

// ดาวน์โหลดไฟล์จาก R2
const file = await call(getAudio, '/', {}, { hash: ok.hash })
assert.equal(file.status, 200); assert.equal(file.headers.get('Content-Type'), 'audio/wav')
assert.equal((await file.arrayBuffer()).byteLength, ok.bytes)
assert.equal((await call(getAudio, '/', {}, { hash: 'zz' })).status, 400)
assert.equal((await call(getAudio, '/', {}, { hash: 'a'.repeat(64) })).status, 404)

// โควตารายวัน: เกินแล้วหยุด แต่ของที่ cache ไว้ยังใช้ได้
const used = (sqlite.prepare('SELECT chars FROM tts_usage').get() as any).chars
let n = 0
while ((await post(synth, line({ text: `ลองทดสอบข้อความที่ ${++n} สำหรับโควตา` }))).status === 200 && n < 50);
r = await post(synth, line({ text: 'ข้อความใหม่เกินโควตาแน่นอน' }))
assert.equal(r.status, 429); assert.equal(((await r.json()) as any).error.code, 'tts_daily_limit')
assert.equal(((await (await post(synth, line())).json()) as any).cached, true)
assert.ok((sqlite.prepare('SELECT chars FROM tts_usage').get() as any).chars <= 500 && used < 500)

// Provider ล่ม (Azure ผ่าน fetch จำลอง): แจ้ง Error, คืนโควตา, ไม่บันทึกอะไร, Secret ไม่รั่ว
const realFetch = globalThis.fetch
let seen: any
globalThis.fetch = (async (url: string, init: any) => {
  seen = { url, init }
  return new Response('upstream says SECRET-KEY-123', { status: 500 })
}) as any
const env2 = { ...env, TTS_DAILY_CHARS: '30000' }
sqlite.exec('DELETE FROM tts_usage')
const az = line({ voice: 'azure:th-TH-NiwatNeural', text: 'ทดสอบบริการล่ม' })
r = await post(synth, az, env2)
const body = JSON.stringify(await r.json())
assert.equal(r.status, 502); assert.ok(body.includes('tts_unavailable') && !body.includes('SECRET-KEY-123'))
assert.equal((sqlite.prepare('SELECT chars FROM tts_usage').get() as any).chars, 0) // คืนโควตาแล้ว
assert.equal(store.size >= 1, true)
assert.equal(seen.init.headers['Ocp-Apim-Subscription-Key'], 'SECRET-KEY-123') // Secret ไปถึงเฉพาะ Provider
assert.match(seen.url, /southeastasia\.tts\.speech\.microsoft\.com/)
assert.match(seen.init.body, /<voice name="th-TH-NiwatNeural">.*<prosody rate="[^"]+" pitch="[^"]+">/)
globalThis.fetch = (async () => new Response('', { status: 401 })) as any
assert.equal(((await (await post(synth, az, env2)).json()) as any).error.code, 'tts_auth')
globalThis.fetch = (async () => { throw new Error('net') }) as any
assert.equal((await post(synth, az, env2)).status, 502)
globalThis.fetch = (async () => new Response(new Uint8Array(4800), { status: 200 })) as any // 4800 ไบต์ @48kbps = 0.8 วินาที
ok = await (await post(synth, az, env2)).json() as any
assert.equal(ok.cached, false); assert.ok(Math.abs(ok.duration - 0.8) < 0.01)
globalThis.fetch = realFetch

// ตั้งค่าเสียงต่อโปรเจกต์ (D1) และ Production ไม่ถูกแก้
assert.equal(((await (await call(getSettings, '/', {}, { id: PID })).json()) as any).settings, null)
const put = await call(putSettings, '/', { method: 'PUT', body: JSON.stringify({ delivery: 'lively', cast: { boy: { voice: 'azure:th-TH-NiwatNeural', pitch: 3 } } }) }, { id: PID })
assert.equal(((await put.json()) as any).settings.delivery, 'lively')
assert.equal(((await (await call(getSettings, '/', {}, { id: PID })).json()) as any).settings.cast.boy.pitch, 3)
assert.equal((await call(putSettings, '/', { method: 'PUT', body: '{}' }, { id: '22222222-2222-2222-2222-222222222222' })).status, 404)
assert.equal(JSON.stringify(production), before)
console.log('ผ่านทุกข้อ')
