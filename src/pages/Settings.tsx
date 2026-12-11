import { useEffect, useState } from 'react'
import { getVoiceConfig, type VoiceConfig } from '../audio/api'
import { VOICES } from '../../shared/audio'
import { Card, Field, PageHeader } from '../components/ui'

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
      <PageHeader title="Settings" subtitle="บันทึกอัตโนมัติในเครื่องนี้" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-5 p-6">
          <h3 className="font-medium text-white">เสียงบรรยาย</h3>
          <Field label="เสียงที่ใช้บรรยาย">
            <select className="field" value={narrator} onChange={(e) => pickVoice(e.target.value)}>
              <option value="">อัตโนมัติ</option>
              {options.map((o) => <option key={o.id} value={o.id}>{o.label} · {o.provider}</option>)}
            </select>
          </Field>
        </Card>
        <Card className="space-y-3 p-6">
          <h3 className="font-medium text-white">การเชื่อมต่อ</h3>
          <p className="text-sm text-ink-300">
            {cfgError ? `โหลดสถานะเสียงไม่ได้: ${cfgError}`
              : !cfg ? 'กำลังตรวจบริการเสียง…'
              : ready.length ? `ตั้งค่าบริการเสียงแล้ว: ${ready.map((p) => p.label).join(', ')}`
              : 'ยังไม่ได้ตั้งค่าบริการเสียง'}
          </p>
        </Card>
      </div>
    </>
  )
}
