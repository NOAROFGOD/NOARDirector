import { useEffect, useState } from 'react'
import { CheckCircle2, Mic, Settings as SettingsIcon, XCircle } from 'lucide-react'
import BoostToggle from '../components/BoostToggle'
import { getVoiceConfig, type VoiceConfig } from '../audio/api'
import { VOICES } from '../../shared/audio'
import { Field, PageHeader, Panel } from '../components/ui'

// เหลือเฉพาะค่าที่ใช้งานจริง: เสียงบรรยาย (บันทึกในเครื่อง) และสถานะบริการเสียง
export default function Settings() {
  const [cfg, setCfg] = useState<VoiceConfig | null>(null)
  const [cfgError, setCfgError] = useState('')
  const [narrator, setNarrator] = useState(() => { try { return localStorage.getItem('noar.narratorVoice') ?? '' } catch { return '' } })

  useEffect(() => {
    getVoiceConfig().then(setCfg).catch((e) => setCfgError(e instanceof Error ? e.message : 'เชื่อมต่อไม่ได้'))
  }, [])

  const ready = cfg?.providers.filter((p) => p.configured) ?? []
  const options = ready.flatMap((p) => (p.voices.length ? p.voices : VOICES.filter((v) => v.provider === p.id)))
  const pickVoice = (v: string) => {
    setNarrator(v)
    try { localStorage.setItem('noar.narratorVoice', v) } catch { /* เก็บไม่ได้ก็ใช้อัตโนมัติ */ }
  }

  return (
    <>
      <PageHeader eyebrow="บัญชี" icon={SettingsIcon} title="ตั้งค่า" subtitle="บันทึกอัตโนมัติในเครื่องนี้" />
      <div className="mx-auto max-w-3xl space-y-5">
        <BoostToggle />

        <Panel title="เสียงบรรยาย" hint="เสียงที่ใช้เมื่อสร้างหนังเรื่องใหม่">
          <div className="flex items-start gap-4">
            <span className="hidden h-10 w-10 shrink-0 place-items-center rounded-xl bg-gold-400/10 text-gold-500 sm:grid"><Mic size={18} /></span>
            <div className="min-w-0 flex-1">
              <Field label="เสียงที่ใช้บรรยาย">
                <select className="field" value={narrator} onChange={(e) => pickVoice(e.target.value)}>
                  <option value="">อัตโนมัติ</option>
                  {options.map((o) => <option key={o.id} value={o.id}>{o.label} · {o.provider}</option>)}
                </select>
              </Field>
            </div>
          </div>
        </Panel>

        <Panel title="การเชื่อมต่อ" hint="สถานะบริการเสียง">
          {cfgError ? (
            <p role="alert" className="flex items-start gap-2 text-sm text-red-700"><XCircle size={16} className="mt-0.5 shrink-0" />โหลดสถานะเสียงไม่ได้: {cfgError}</p>
          ) : !cfg ? (
            <p role="status" className="text-sm text-ink-300">กำลังตรวจบริการเสียง…</p>
          ) : ready.length ? (
            <p className="flex items-start gap-2 text-sm text-ink-200"><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600" />ตั้งค่าบริการเสียงแล้ว: {ready.map((p) => p.label).join(', ')}</p>
          ) : (
            <p className="flex items-start gap-2 text-sm text-ink-300"><XCircle size={16} className="mt-0.5 shrink-0 text-ink-400" />ยังไม่ได้ตั้งค่าบริการเสียง</p>
          )}
        </Panel>
      </div>
    </>
  )
}
