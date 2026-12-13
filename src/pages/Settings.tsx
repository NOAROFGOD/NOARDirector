import { useEffect, useState } from 'react'
import { CheckCircle2, XCircle } from 'lucide-react'
import { getVoiceConfig, type VoiceConfig } from '../audio/api'
import { VOICES } from '../../shared/audio'
import { Container, Field, PageHeader, Panel } from '../components/ui'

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
    <Container className="!max-w-[720px] pb-20">
      <PageHeader title="ตั้งค่า" subtitle="บันทึกอัตโนมัติในเครื่องนี้" />
      <div className="space-y-5">
        <Panel title="เสียงบรรยาย" hint="เสียงที่ใช้เมื่อสร้างหนังเรื่องใหม่">
          <Field label="เสียงที่ใช้บรรยาย">
            <select className="field" value={narrator} onChange={(e) => pickVoice(e.target.value)}>
              <option value="">อัตโนมัติ</option>
              {options.map((o) => <option key={o.id} value={o.id}>{o.label} · {o.provider}</option>)}
            </select>
          </Field>
        </Panel>

        <Panel title="การเชื่อมต่อ" hint="สถานะบริการเสียง">
          {cfgError ? (
            <p role="alert" className="flex items-start gap-2.5 text-[15px] text-[#d70015]"><XCircle size={18} className="mt-0.5 shrink-0" />โหลดสถานะเสียงไม่ได้: {cfgError}</p>
          ) : !cfg ? (
            <p role="status" className="text-[15px] text-ink-400">กำลังตรวจบริการเสียง…</p>
          ) : ready.length ? (
            <p className="flex items-start gap-2.5 text-[15px] text-ink-100"><CheckCircle2 size={18} className="mt-0.5 shrink-0 text-[#34c759]" />ตั้งค่าบริการเสียงแล้ว: {ready.map((p) => p.label).join(', ')}</p>
          ) : (
            <p className="flex items-start gap-2.5 text-[15px] text-ink-400"><XCircle size={18} className="mt-0.5 shrink-0" />ยังไม่ได้ตั้งค่าบริการเสียง</p>
          )}
        </Panel>
      </div>
    </Container>
  )
}
