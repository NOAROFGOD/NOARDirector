// รวมระบบเสียงเข้ากับ Movie Studio: บทพูด, สถานะ cache, สร้างเสียง, ตั้งค่า, ตัวเล่นที่ซิงก์กับ Timeline
// กฎเหล็ก: ความผิดพลาดของเสียงทุกชนิดกลายเป็นข้อความแจ้งเตือนเท่านั้น ไม่กระทบตัวเล่นภาพ
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Production } from '../../shared/director'
import {
  LEAD, applyNarrationTiming, applyTiming, buildScript, planNarration, planMusic, planSfx, prepareLine, lineHash, sanitizeSettings, defaultSettings,
  type AudioSettings, type ProviderId, type ScriptLine,
} from '../../shared/audio'
import { fetchAudio, getVoiceConfig, loadAudioSettings, lookupLines, saveAudioSettings, synthesizeLine, type VoiceConfig } from './api'
import { AudioEngine, type Mix, type Tracks } from './engine'
import { stitch, toWavBlob } from './stitch'
import { ApiError } from '../api'

export type ClipState = 'none' | 'checking' | 'missing' | 'cached' | 'loading' | 'ready' | 'generating' | 'error'
export interface Clip { state: ClipState; hash?: string; duration?: number; error?: string }

export interface Transport {
  unlock(): void
  play(t: number, speed: number): void
  pause(): void
  seek(t: number): void
  clock(): number | null
}

// ข้อผิดพลาดระดับระบบ: ไม่มีประโยชน์ที่จะลองบรรทัดถัดไป
const FATAL = ['unauthorized', 'not_configured', 'tts_not_configured', 'tts_auth', 'tts_daily_limit', 'tts_rate_limited', 'storage_failed']
const msg = (e: unknown) => (e instanceof Error ? e.message : 'เกิดข้อผิดพลาด')
const keyOf = (id?: string) => `noar-audio:${id ?? 'draft'}`
const restore = (id?: string) => {
  try { return sanitizeSettings(JSON.parse(localStorage.getItem(keyOf(id)) ?? 'null')) } catch { return defaultSettings() }
}
const buffers = new Map<string, AudioBuffer>() // cache ในหน่วยความจำของแท็บ (hash -> เสียงที่ถอดรหัสแล้ว)

export function useAudio(base: Production | null, projectId: string | undefined) {
  const engine = useMemo(() => new AudioEngine(), [])
  const [settings, setSettings] = useState<AudioSettings>(() => restore(projectId))
  const [config, setConfig] = useState<VoiceConfig | null>(null)
  const [clips, setClips] = useState<Record<number, Clip>>({})
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [job, setJob] = useState({ done: 0, total: 0 })
  const [online, setOnline] = useState<'unknown' | 'ok' | 'down'>('unknown')
  const stop = useRef(false)
  // สำเนาล่าสุดของแทร็ก/มิกซ์ที่ตัวเล่นใช้ — ให้ตัวเรนเดอร์ (Phase 5) หยิบไปมิกซ์ไฟล์เสียงชุดเดียวกับที่ได้ยินตอนพรีวิว
  const tracksRef = useRef<Tracks>({ voice: [], music: [], sfx: [], ambience: [] })
  const mixRef = useRef<Mix>({ master: 0.9, voice: 1, music: 0.35, sfx: 0.7, sfxOn: true, ambienceOn: true })

  useEffect(() => {
    engine.onError = setNotice
    return () => engine.dispose()
  }, [engine])

  // ตั้งค่า: จำในเครื่อง + โหลดจาก D1 เมื่อเปลี่ยนโปรเจกต์
  useEffect(() => {
    const local = restore(projectId)
    // โปรเจกต์ใหม่ที่มีบทตัวละคร (โหมด USER SCRIPT) เริ่มด้วยการพากย์ทีละช็อตหลายเสียง แทนผู้บรรยายคนเดียว
    let fresh = true
    try { fresh = localStorage.getItem(keyOf(projectId)) === null } catch { /* ถือว่าใหม่ */ }
    if (fresh && base?.timeline.some((t) => t.speaker && t.speaker !== 'narrator')) local.narration = false
    let fav = ''
    try { fav = localStorage.getItem('noar.narratorVoice') ?? '' } catch { /* ใช้อัตโนมัติ */ }
    if (fav && !local.cast.narrator?.voice) local.cast = { ...local.cast, narrator: { voice: fav, pitch: local.cast.narrator?.pitch ?? 0 } }
    setSettings(local)
    if (!projectId) return
    loadAudioSettings(projectId).then((r) => r.settings && setSettings(r.settings)).catch(() => {})
  }, [projectId])
  useEffect(() => {
    const t = setTimeout(() => { try { localStorage.setItem(keyOf(projectId), JSON.stringify(settings)) } catch { /* ไม่บันทึกในเครื่อง */ } }, 400)
    return () => clearTimeout(t)
  }, [settings, projectId])

  const refreshConfig = useCallback(async () => {
    try {
      setConfig(await getVoiceConfig())
      setOnline('ok')
      setNotice('')
    } catch (e) {
      setOnline('down')
      setNotice(`บริการเสียงไม่พร้อม: ${msg(e)} — ภาพเคลื่อนไหวยังใช้งานได้ตามปกติ`)
    }
  }, [])
  useEffect(() => { refreshConfig() }, [refreshConfig])

  const provider: ProviderId | null = settings.provider === 'auto' ? (config?.default ?? null) : settings.provider
  const providerReady = !!provider && !!config?.providers.find((p) => p.id === provider)?.configured

  const script: ScriptLine[] = useMemo(
    () => (base && provider ? buildScript(base, settings, provider) : []),
    [base, settings, provider],
  )

  // ตรวจ cache (ไม่เรียก AI) ทุกครั้งที่บท/เสียง/น้ำเสียงเปลี่ยน
  const sig = useMemo(() => JSON.stringify(script.map((l) => l.request)), [script])
  useEffect(() => {
    if (!script.length || online === 'down') { setClips({}); return }
    let alive = true
    const timer = setTimeout(async () => {
      try {
        const reqs = script.map((l) => l.request).filter((r): r is NonNullable<typeof r> => !!r)
        const rows = reqs.length ? (await lookupLines(reqs)).lines : []
        if (!alive) return
        let k = 0
        const next: Record<number, Clip> = {}
        for (const l of script) {
          if (!l.request) { next[l.index] = { state: 'none' }; continue }
          const r = rows[k++]
          next[l.index] = r.ready
            ? { state: buffers.has(r.hash) ? 'ready' : 'cached', hash: r.hash, duration: buffers.get(r.hash)?.duration ?? r.duration ?? undefined }
            : { state: 'missing', hash: r.hash }
        }
        setClips((old) => {
          for (const l of script) if (old[l.index]?.state === 'generating' && next[l.index]?.state === 'missing') next[l.index] = old[l.index]
          return next
        })
        setOnline('ok')
      } catch (e) {
        if (alive) { setOnline('down'); setNotice(`ตรวจไฟล์เสียงไม่ได้: ${msg(e)} — ภาพเคลื่อนไหวยังใช้งานได้ตามปกติ`) }
      }
    }, 600)
    return () => { alive = false; clearTimeout(timer) }
  }, [sig, online === 'down'])

  const setClip = (i: number, c: Clip) => setClips((o) => ({ ...o, [i]: c }))

  /** ดาวน์โหลด+ถอดรหัสเสียงที่ cache ไว้ใน R2 */
  const load = useCallback(async (i: number, hash: string) => {
    if (buffers.has(hash)) return setClip(i, { state: 'ready', hash, duration: buffers.get(hash)!.duration })
    setClip(i, { state: 'loading', hash })
    try {
      const buf = await engine.decode(await fetchAudio(hash))
      buffers.set(hash, buf)
      setClip(i, { state: 'ready', hash, duration: buf.duration })
    } catch (e) {
      setClip(i, { state: 'error', hash, error: msg(e) })
    }
  }, [engine])

  // โหลดเสียงที่พร้อมแล้วล่วงหน้า (จำกัดทีละ 3)
  useEffect(() => {
    const todo = Object.entries(clips).filter(([, c]) => c.state === 'cached' && c.hash)
    if (!todo.length) return
    let alive = true
    ;(async () => {
      for (let n = 0; n < todo.length && alive; n += 3)
        await Promise.all(todo.slice(n, n + 3).map(([i, c]) => load(Number(i), c.hash!)))
    })()
    return () => { alive = false }
  }, [clips, load])

  const generate = useCallback(async (only?: number) => {
    const targets = script.filter((l) => l.request && (only === undefined ? clips[l.index]?.state === 'missing' || clips[l.index]?.state === 'error' : l.index === only))
    if (!targets.length) return
    stop.current = false
    setBusy(true)
    setJob({ done: 0, total: targets.length })
    setNotice('')
    let failed = 0
    let fatal = ''
    const queue = [...targets]
    const worker = async () => {
      for (let l = queue.shift(); l && !stop.current && !fatal; l = queue.shift()) {
        setClip(l.index, { state: 'generating' })
        try {
          const r = await synthesizeLine(l.request!)
          await load(l.index, r.hash)
        } catch (e) {
          failed++
          const m = msg(e)
          setClip(l.index, { state: 'error', error: m })
          // ข้อผิดพลาดระดับระบบ (ไม่มีคีย์/โควตา/ไม่มีสิทธิ์) หยุดทั้งชุด ไม่ยิงซ้ำ
          if (e instanceof ApiError && FATAL.includes(e.code)) fatal = m
        }
        setJob((j) => ({ ...j, done: j.done + 1 }))
      }
    }
    await Promise.all([worker(), worker()])
    if (fatal) stop.current = true // กันสร้างอัตโนมัติยิงซ้ำ
    setBusy(false)
    if (fatal) setNotice(`หยุดสร้างเสียง: ${fatal}`)
    else if (failed) setNotice(`สร้างเสียงไม่สำเร็จ ${failed} บรรทัด (กด "สร้างใหม่" ที่บรรทัดนั้นได้) — ภาพยังเล่นได้ตามปกติ`)
    refreshConfig()
  }, [script, clips, load, refreshConfig])
  const cancel = () => { stop.current = true }

  // สร้างเสียงอัตโนมัติ: ชุดบรรทัดที่ขาดชุดเดียวกันลองครั้งเดียว และหยุดเมื่อผู้ใช้กดหยุดหรือเจอข้อผิดพลาดระดับระบบ
  const tried = useRef(new Set<string>())
  useEffect(() => {
    if (!providerReady || busy || stop.current) return
    const key = script.filter((l) => l.request && clips[l.index]?.state === 'missing').map((l) => clips[l.index].hash).join()
    if (!key || tried.current.has(key)) return
    const timer = setTimeout(() => { tried.current.add(key); void generate() }, 1200)
    return () => clearTimeout(timer)
  }, [providerReady, busy, script, clips, generate])

  // ───── ไทม์ไลน์ที่ใช้เล่น: ต้นฉบับ หรือจัดเวลาใหม่ตามความยาวเสียงจริง (ไม่แก้ Production ที่บันทึก) ─────
  const durations = useMemo(() => {
    const d: Record<string, number> = {}
    for (const l of script) {
      const c = clips[l.index]
      if (c?.state === 'ready' && c.duration) d[l.shotId] = c.duration
    }
    return d
  }, [script, clips])
  // โหมดบรรยายต่อเนื่อง: ได้ครบทุกท่อนแล้วจึงต่อเป็นแทร็กยาวและจัดภาพตามเสียง
  const narration = useMemo(() => {
    if (!settings.narration || !script.length) return null
    const plan = planNarration(script, (i) => (clips[i]?.state === 'ready' ? clips[i].duration : undefined))
    if (!plan) return null
    const bufs = script.flatMap((l) => {
      const c = clips[l.index]
      return l.request && c?.hash ? [buffers.get(c.hash)].filter((b): b is AudioBuffer => !!b) : []
    })
    return { plan, track: stitch(bufs), bufs }
  }, [settings.narration, script, clips])
  const production = useMemo(
    () => {
      if (!base) return base
      if (narration) return applyNarrationTiming(base, narration.plan)
      return settings.retime && Object.keys(durations).length ? applyTiming(base, durations) : base
    },
    [base, settings.retime, durations, narration],
  )

  // ส่งแทร็กทั้งหมดให้ตัวเล่นเสียง เวลาเริ่มพูดอิงจากไทม์ไลน์ที่ใช้เล่นจริง
  useEffect(() => {
    if (!production) { tracksRef.current = { voice: [], music: [], sfx: [], ambience: [] }; return engine.setTracks(tracksRef.current) }
    const byShot = new Map(production.timeline.map((t) => [t.id, t]))
    const voice = settings.narration && !narration
      ? [] // รอให้ครบทุกท่อนก่อนจึงเล่นเป็นแทร็กยาว
      : narration
      ? narration.track
        ? [{ id: 'narration', start: LEAD, buffer: narration.track }] // แทร็กยาวไฟล์เดียว
        : narration.bufs.map((buffer, i) => ({ id: `narration-${i}`, start: LEAD + narration.plan.chunkStarts[i], buffer })) // สำรอง: วางท่อนต่อกันเป๊ะ
      : script.flatMap((l) => {
          const c = clips[l.index]
          const buffer = c?.hash && c.state === 'ready' ? buffers.get(c.hash) : undefined
          const shot = byShot.get(l.shotId)
          return buffer && shot ? [{ id: l.shotId, start: shot.start + LEAD, buffer }] : []
        })
    const sfx = planSfx(production)
    tracksRef.current = { voice, music: planMusic(production, settings.music), sfx: sfx.cues, ambience: sfx.ambience }
    engine.setTracks(tracksRef.current)
  }, [engine, production, script, clips, settings.music, settings.narration, narration])

  useEffect(() => {
    const v = settings.volume
    const m = settings.mute
    mixRef.current = {
      master: v.master, voice: m.voice ? 0 : v.voice, music: m.music ? 0 : v.music, sfx: m.sfx ? 0 : v.sfx,
      sfxOn: settings.sfx, ambienceOn: settings.ambience,
    }
    engine.setMix(mixRef.current)
  }, [engine, settings.volume, settings.mute, settings.sfx, settings.ambience])

  const transport: Transport = useMemo(() => ({
    unlock: () => engine.unlock(),
    play: (t, speed) => engine.play(t, speed),
    pause: () => engine.pause(),
    seek: (t) => engine.seek(t),
    clock: () => engine.clock(),
  }), [engine])

  /** ดาวน์โหลดไฟล์เสียงบรรยายยาวไฟล์เดียว (WAV) */
  const downloadNarration = () => {
    if (!narration?.track) return setNotice('ยังไม่มีไฟล์เสียงยาว — สร้างเสียงให้ครบทุกท่อนก่อน')
    const url = URL.createObjectURL(toWavBlob(narration.track))
    const a = document.createElement('a')
    a.href = url
    a.download = 'narration.wav'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }

  const patch = (p: Partial<AudioSettings>) => setSettings((s) => ({ ...s, ...p }))
  const save = async () => {
    if (!projectId) return setNotice('บันทึกโปรเจกต์ก่อน แล้วค่อยบันทึกการตั้งค่าเสียง')
    try {
      setSettings((await saveAudioSettings(projectId, settings)).settings)
      setNotice('บันทึกการตั้งค่าเสียงแล้ว')
    } catch (e) {
      setNotice(`บันทึกการตั้งค่าเสียงไม่สำเร็จ: ${msg(e)}`)
    }
  }

  /** ฟังเสียงของบรรทัดเดียว (สร้างก่อนถ้ายังไม่มี) */
  const previewLine = async (i: number) => {
    engine.unlock()
    const c = clips[i]
    if (c?.state !== 'ready' || !c.hash) return generate(i)
    engine.preview(buffers.get(c.hash)!)
  }

  /** ตัวอย่างเสียงของตัวละคร (ข้อความสั้น ผ่าน cache เดียวกัน) */
  const previewVoice = async (voice: string, pitch: number, narrator: boolean) => {
    engine.unlock()
    try {
      const req = { text: 'สวัสดีครับ วันนี้มีเรื่องน่าสนใจมาเล่าให้ฟัง', voice, mood: 'smile', pace: settings.pace, delivery: settings.delivery, pitch, narrator, fit: null }
      const hash = await lineHash(prepareLine(req))
      if (!buffers.has(hash)) {
        await synthesizeLine(req)
        buffers.set(hash, await engine.decode(await fetchAudio(hash)))
      }
      engine.preview(buffers.get(hash)!)
      refreshConfig()
    } catch (e) {
      setNotice(`ฟังตัวอย่างเสียงไม่ได้: ${msg(e)}`)
    }
  }

  return {
    engine, transport, settings, patch, config, provider, providerReady, online, notice, setNotice, busy, job,
    script, clips, production, narration, downloadNarration, generate, cancel, save, previewLine, previewVoice, refreshConfig,
    snapshot: () => ({ production: production ?? base, tracks: tracksRef.current, mix: mixRef.current }),
    missing: script.filter((l) => l.request && (clips[l.index]?.state === 'missing' || clips[l.index]?.state === 'error')),
  }
}
