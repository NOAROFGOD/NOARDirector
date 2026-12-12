import AiWaiting from './AiWaiting'
import { Component, type ReactNode } from 'react'
import { AlertTriangle, Loader2, Music, Play, Download, RefreshCw, Save, Sparkles, Volume2, VolumeX, Mic } from 'lucide-react'
import {
  DELIVERIES, DELIVERY_LABEL, MUSIC_CHOICES, MUSIC_LABEL, PACES, PACE_LABEL, VOICES, castMembers, defaultVoice, overruns, parseVoiceId,
  type AudioSettings, type VoiceInfo,
} from '../../shared/audio'
import type { Production } from '../../shared/director'
import type { Clip, ClipState } from '../audio/useAudio'
import { Badge, Button, Card, Field, Toggle, cn } from './ui'

type Audio = ReturnType<typeof import('../audio/useAudio').useAudio>

/** ถ้าแผงเสียงพัง ให้พังเฉพาะแผงนี้ ไม่ลากตัวเล่นภาพ/หน้าสตูดิโอไปด้วย */
export class AudioBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(e: unknown) { console.error('AudioPanel', e) }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <Card className="p-5 text-sm text-ink-300">
        <AlertTriangle className="mr-2 inline text-gold-300" size={16} />
        แผงเสียงมีปัญหา แต่ตัวเล่นภาพเคลื่อนไหวยังใช้ได้ตามปกติ —{' '}
        <button className="text-gold-300 underline" onClick={() => this.setState({ failed: false })}>ลองเปิดใหม่</button>
      </Card>
    )
  }
}

const STATE: Record<ClipState, { label: string; tone: 'gray' | 'gold' | 'green' | 'red' | 'iris' }> = {
  none: { label: 'ไม่มีเสียงอ่าน', tone: 'gray' }, checking: { label: 'กำลังตรวจ', tone: 'gray' },
  missing: { label: 'ยังไม่สร้าง', tone: 'iris' }, cached: { label: 'มีใน R2', tone: 'green' },
  loading: { label: 'กำลังโหลด', tone: 'gold' }, ready: { label: 'พร้อม', tone: 'green' },
  generating: { label: 'กำลังสร้าง', tone: 'gold' }, error: { label: 'ผิดพลาด', tone: 'red' },
}

const Slider = ({ label, value, onChange, muted, onMute }: {
  label: string; value: number; onChange: (v: number) => void; muted?: boolean; onMute?: () => void
}) => (
  <div className="flex items-center gap-2">
    <span className="w-20 shrink-0 text-xs text-ink-300">{label}</span>
    <input type="range" aria-label={`ระดับเสียง${label}`} min={0} max={1} step={0.01} value={value}
      onChange={(e) => onChange(Number(e.target.value))} className="min-w-0 flex-1 accent-[#4f46e5]" />
    <span className="w-9 text-right text-xs tabular-nums text-ink-400">{Math.round(value * 100)}</span>
    {onMute && (
      <button type="button" onClick={onMute} aria-label={`${muted ? 'เปิด' : 'ปิด'}เสียง${label}`} aria-pressed={muted}
        className={cn('rounded-md p-1', muted ? 'text-red-700' : 'text-ink-300 hover:text-ink-100')}>
        {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
      </button>
    )}
  </div>
)

function voiceOptions(a: Audio): VoiceInfo[] {
  const ready = new Set(a.config?.providers.filter((p) => p.configured).map((p) => p.id))
  const fromServer = a.config?.providers.flatMap((p) => (p.configured ? p.voices : [])) ?? []
  return fromServer.length ? fromServer : VOICES.filter((v) => ready.has(v.provider))
}

function Cast({ a, production }: { a: Audio; production: Production }) {
  const opts = voiceOptions(a)
  const s = a.settings
  return (
    <div className="space-y-3">
      {castMembers(production).filter((m) => !a.settings.narration || m.key === 'narrator').map((m) => {
        const entry = s.cast[m.key]
        const auto = a.provider ? defaultVoice(a.provider, m.gender) : ''
        const voice = entry?.voice || ''
        const pitch = entry ? entry.pitch : m.defaultPitch
        const set = (p: Partial<{ voice: string; pitch: number }>) =>
          a.patch({ cast: { ...s.cast, [m.key]: { voice, pitch, ...p } } })
        const custom = voice && !opts.some((o) => o.id === voice)
        return (
          <div key={m.key} className="rounded-xl border border-ink-700 p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="truncate text-sm text-ink-100">{m.label}</span>
              <Button size="sm" icon={Play} disabled={!a.providerReady} onClick={() => a.previewVoice(voice || auto, pitch, m.key === 'narrator')}>ฟังตัวอย่าง</Button>
            </div>
            <select className="field" aria-label={`เสียงของ ${m.label}`} value={voice} onChange={(e) => set({ voice: e.target.value })}>
              <option value="">อัตโนมัติ{auto ? ` (${auto.split(':')[1]})` : ''}</option>
              {opts.map((o) => <option key={o.id} value={o.id}>{o.label} · {o.provider}</option>)}
              {custom && <option value={voice}>{voice}</option>}
            </select>
            <input className="field mt-2" placeholder="หรือพิมพ์รหัสเสียงเอง เช่น azure:th-TH-NiwatNeural" defaultValue={custom ? voice : ''}
              onBlur={(e) => { const v = e.target.value.trim(); if (v && parseVoiceId(v)) set({ voice: v }) }} />
            <div className="mt-2">
              <Slider label={`ระดับเสียง ${pitch > 0 ? '+' : ''}${pitch}`} value={(pitch + 6) / 12} onChange={(v) => set({ pitch: Math.round(v * 12 - 6) })} />
            </div>
          </div>
        )
      })}
    </div>
  )
}

function Lines({ a }: { a: Audio }) {
  return (
    <div className="max-h-96 space-y-1.5 overflow-y-auto pr-1">
      {a.script.map((l) => {
        const c: Clip = a.clips[l.index] ?? { state: l.request ? 'checking' : 'none' }
        const over = !a.settings.narration && c.state === 'ready' && c.duration ? overruns(l.slot, c.duration) : false
        return (
          <div key={l.index} className="flex items-start gap-2 rounded-lg border border-ink-700/70 p-2">
            <span className="mt-0.5 w-6 shrink-0 text-[10px] text-ink-400">#{l.index + 1}</span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink-400">
                <span className="text-ink-200">{l.label}</span><span>· {l.mood}</span>
                {a.settings.narration
                  ? c.duration ? <span>· {c.duration.toFixed(1)}s · {l.shots?.length ?? 1} ช็อต</span> : <span>· {l.shots?.length ?? 1} ช็อต</span>
                  : c.duration ? <span>· {c.duration.toFixed(1)}s / {l.slot.toFixed(1)}s</span> : <span>· ช่อง {l.slot.toFixed(1)}s</span>}
              </div>
              <div className="line-clamp-2 text-xs text-ink-100">{l.text.replace(/\|/g, ' ')}</div>
              {c.error && <div className="mt-0.5 text-[11px] text-red-700">{c.error}</div>}
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <Badge tone={over ? 'gold' : STATE[c.state].tone}>{over ? 'เกินเวลา' : STATE[c.state].label}</Badge>
              {l.request && (
                <button type="button" aria-label={c.state === 'ready' ? 'ฟังบรรทัดนี้' : 'สร้างเสียงบรรทัดนี้'} disabled={a.busy || c.state === 'generating' || !a.providerReady && c.state !== 'ready'}
                  onClick={() => a.previewLine(l.index)} className="rounded-md p-1 text-ink-300 hover:text-ink-100 disabled:opacity-40">
                  {c.state === 'generating' || c.state === 'loading' ? <Loader2 size={14} className="animate-spin" /> : c.state === 'ready' ? <Play size={14} /> : <RefreshCw size={14} />}
                </button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default function AudioPanel({ a, base }: { a: Audio; base: Production }) {
  const s = a.settings
  const vol = (k: keyof AudioSettings['volume']) => (v: number) => a.patch({ volume: { ...s.volume, [k]: v } })
  const mute = (k: keyof AudioSettings['mute']) => () => a.patch({ mute: { ...s.mute, [k]: !s.mute[k] } })
  const chars = a.missing.reduce((n, l) => n + (l.request ? l.request.text.replace(/\|/g, '').length : 0), 0)
  const q = a.config?.quota
  const status =
    a.online === 'down' ? <Badge tone="red">บริการเสียงไม่พร้อม</Badge>
    : !a.config ? <Badge>ยังไม่เชื่อมต่อ</Badge>
    : a.providerReady ? <Badge tone="green">{a.provider} พร้อม</Badge>
    : <Badge tone="gold">ยังไม่ตั้งค่า TTS</Badge>

  return (
    <Card className="space-y-5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-medium text-ink-100"><Mic size={16} className="text-gold-300" />เสียงพากย์และดนตรี</h3>
        {status}
      </div>

      {a.notice && (
        <p role="status" className="rounded-xl border border-gold-400/25 bg-gold-400/10 px-3 py-2 text-xs text-gold-300">{a.notice}</p>
      )}
      {a.online !== 'down' && a.config && !a.providerReady && (
        <p className="rounded-xl border border-dashed border-ink-600 px-3 py-2 text-xs text-ink-300">
          ยังไม่มีผู้ให้บริการเสียงที่ตั้งค่าครบ — ตั้ง Secret ฝั่ง Backend (เช่น AZURE_SPEECH_KEY + AZURE_SPEECH_REGION) ดูขั้นตอนใน README
          ระหว่างนี้ดนตรีและเสียงประกอบยังเล่นได้ และภาพเคลื่อนไหวไม่ได้รับผลกระทบ
        </p>
      )}
      {!a.config && a.online === 'unknown' && (
        <p className="text-xs text-ink-400">ใส่รหัสเข้าสตูดิโอที่หน้าหนังของฉัน เพื่อเชื่อมต่อบริการเสียง แล้วกดโหลดสถานะ</p>
      )}

      <div className="space-y-2">
        <h4 className="text-xs font-medium text-ink-300">ระดับเสียง (ปุ่ม เล่น/หยุด ใช้ที่ตัวเล่นด้านซ้าย — เสียงเล่นที่ความเร็ว 1x เท่านั้น)</h4>
        <Slider label="รวม" value={s.volume.master} onChange={vol('master')} />
        <Slider label="เสียงพูด" value={s.volume.voice} onChange={vol('voice')} muted={s.mute.voice} onMute={mute('voice')} />
        <Slider label="ดนตรี" value={s.volume.music} onChange={vol('music')} muted={s.mute.music} onMute={mute('music')} />
        <Slider label="เอฟเฟกต์" value={s.volume.sfx} onChange={vol('sfx')} muted={s.mute.sfx} onMute={mute('sfx')} />
        <p className="text-[11px] text-ink-400">ดนตรีจะเบาลงอัตโนมัติขณะมีเสียงพูด</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="น้ำเสียง">
          <select className="field" value={s.delivery} onChange={(e) => a.patch({ delivery: e.target.value as AudioSettings['delivery'] })}>
            {DELIVERIES.map((d) => <option key={d} value={d}>{DELIVERY_LABEL[d]}</option>)}
          </select>
        </Field>
        <Field label="จังหวะการพูด">
          <select className="field" value={s.pace} onChange={(e) => a.patch({ pace: e.target.value as AudioSettings['pace'] })}>
            {PACES.map((p) => <option key={p} value={p}>{PACE_LABEL[p]}</option>)}
          </select>
        </Field>
        <Field label="ดนตรีประกอบ">
          <select className="field" value={s.music} onChange={(e) => a.patch({ music: e.target.value as AudioSettings['music'] })}>
            {MUSIC_CHOICES.map((m) => <option key={m} value={m}>{MUSIC_LABEL[m]}</option>)}
          </select>
        </Field>
      </div>

      <div className="divide-y divide-ink-700 border-y border-ink-700">
        <Toggle checked={s.narration} onChange={(v) => a.patch({ narration: v })} label="ผู้บรรยายคนเดียว เสียงยาวไฟล์เดียวทั้งเรื่อง" hint="อ่านบททุกช็อตต่อเนื่องด้วยเสียงเดียว ภาพจะเปลี่ยนตามเสียงให้อัตโนมัติ (ปิด = พากย์ทีละช็อตแบบเดิม)" />
        {!s.narration && <Toggle checked={s.autoFit} onChange={(v) => a.patch({ autoFit: v })} label="เร่งจังหวะอัตโนมัติให้พูดทันช็อต" hint="เร่งได้ไม่เกิน 25% (เปลี่ยนค่านี้ = สร้างเสียงใหม่เฉพาะบรรทัดที่ได้รับผล)" />}
        {!s.narration && <Toggle checked={s.retime} onChange={(v) => a.patch({ retime: v })} label="ขยายช็อตตามความยาวเสียงจริง" hint="ใช้เฉพาะตอนพรีวิว ไม่แก้ Production JSON ที่บันทึก" />}
        <Toggle checked={s.sfx} onChange={(v) => a.patch({ sfx: v })} label="เสียงประกอบ (SFX) ตามฉาก" />
        <Toggle checked={s.ambience} onChange={(v) => a.patch({ ambience: v })} label="เสียงบรรยากาศ (นก จิ้งหรีด น้ำ ลม)" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {a.busy && <AiWaiting model="VOICE" label={`AI กำลังสร้างเสียง เสร็จแล้ว ${a.job.done} จาก ${a.job.total} รายการ`} pct={a.job.total ? (a.job.done / a.job.total) * 100 : 0} action={<Button onClick={a.cancel}>หยุดสร้าง</Button>} />}
        {a.busy ? (
          <Button onClick={a.cancel}>หยุดสร้าง</Button>
        ) : (
          <Button variant="primary" icon={Sparkles} disabled={!a.providerReady || !a.missing.length} onClick={() => a.generate()}>
            {a.missing.length ? (s.narration ? `สร้างเสียงบรรยายทั้งเรื่อง (${a.missing.length} ท่อน · ${chars} ตัวอักษร)` : `สร้างเสียงที่ยังไม่มี (${a.missing.length} บรรทัด · ${chars} ตัวอักษร)`) : 'เสียงครบแล้ว'}
          </Button>
        )}
        {s.narration && <Button icon={Download} disabled={!a.narration?.track} onClick={a.downloadNarration}>ดาวน์โหลดเสียงบรรยาย (.wav)</Button>}
        <Button icon={Save} onClick={a.save}>บันทึกการตั้งค่าเสียง</Button>
        <Button size="sm" icon={RefreshCw} aria-label="โหลดสถานะบริการเสียงใหม่" onClick={a.refreshConfig} />
      </div>
      {q && <p className="text-[11px] text-ink-400">วันนี้ใช้ {q.chars.toLocaleString()} ตัวอักษร (ไม่จำกัด)</p>}

      <details className="group rounded-xl border border-ink-700 p-3">
        <summary className="cursor-pointer text-sm text-ink-100">{s.narration ? 'เสียงผู้บรรยาย' : `เสียงตัวละคร (${castMembers(base).length})`}</summary>
        <div className="mt-3"><Cast a={a} production={base} /></div>
      </details>
      <details className="rounded-xl border border-ink-700 p-3" open>
        <summary className="flex cursor-pointer items-center gap-2 text-sm text-ink-100"><Music size={14} />{s.narration ? `บทบรรยาย (${a.script.length} ท่อน)` : `บทพูดตามช็อต (${a.script.length})`}</summary>
        <div className="mt-3"><Lines a={a} /></div>
      </details>
    </Card>
  )
}
