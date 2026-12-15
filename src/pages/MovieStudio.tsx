import { useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Download, Film, SlidersHorizontal, Volume2, Wrench, X } from 'lucide-react'
import { Button, Container, EmptyState, Field, PageHeader, Panel, Tabs, cn } from '../components/ui'
import MoviePreview from '../components/MoviePreview'
import { previewProduction } from '../api'
import { characters, scenes } from '../data/mock'
import { SaveBar } from '../components/ProjectTools'
import ProjectVersions from '../components/ProjectVersions'
import AudioPanel, { AudioBoundary } from '../components/AudioPanel'
import ExportPanel from '../components/ExportPanel'
import { ShotCounter, StudioBatchPanel, StudioStats, StudioToolbar } from '../components/StudioTools'
import { useAudio } from '../audio/useAudio'
import { useDraft } from '../store'
import type { Shot } from '../types'

const views: Shot['view'][] = ['wide', 'mid', 'close', 'face']
const cams: Shot['cam'][] = ['still', 'push', 'pull', 'left', 'right', 'up', 'down', 'shake', 'drift']
const camLabel: Record<Shot['cam'], string> = { still: 'นิ่ง', push: 'ดันกล้องเข้า', pull: 'ดึงกล้องออก', left: 'แพนซ้าย', right: 'แพนขวา', up: 'แพนขึ้น', down: 'แพนลง', shake: 'สั่นกระแทก', drift: 'ลอยช้าๆ' }
const viewLabel: Record<Shot['view'], string> = { wide: 'กว้าง', mid: 'กลาง', close: 'ใกล้', face: 'ใบหน้า' }

type Tab = 'shot' | 'audio' | 'export' | 'tools'

export default function MovieStudio() {
  const warnings: string[] = (useLocation().state as { warnings?: string[] } | null)?.warnings ?? []
  const nav = useNavigate()
  const { draft, updateShot, updateProduction } = useDraft()
  const [idx, setIdx] = useState(0)
  const [tab, setTab] = useState<Tab>('shot')
  const total = draft.shots.length
  const cur = Math.min(idx, Math.max(total - 1, 0))
  const shot = draft.shots[cur]

  const base = useMemo(() => (draft.shots.length ? previewProduction(draft) : null), [draft])
  // เสียงแยกจากภาพ: ถ้าบริการเสียงล้ม audio.production จะเท่ากับ base และตัวเล่นภาพไม่รู้เรื่องเลย
  const audio = useAudio(base, draft.projectId)
  const production = audio.production ?? base

  if (!shot) {
    return (
      <Container wide className="pb-20">
        <PageHeader title="สตูดิโอ" />
        <EmptyState icon={Film} title="ยังไม่มีช็อต" hint="เพิ่มช็อตที่หน้าบทและช็อตก่อน แล้วกลับมาตัดต่อที่นี่"
          action={<Button variant="primary" onClick={() => nav('/story')}>ไปหน้าบทและช็อต</Button>} />
      </Container>
    )
  }

  const toggleItem = (id: string) => {
    const has = shot.items.includes(id)
    updateShot(shot.id, { items: has ? shot.items.filter((x) => x !== id) : [...shot.items, id] })
  }

  const secPerShot = shot.sec ?? (total ? draft.duration / total : 0)

  return (
    <Container wide className="pb-20">
      {warnings.length > 0 && (
        <div role="alert" className="mb-3 rounded-xl border border-amber-400/50 bg-amber-400/10 p-3 text-sm">
          {warnings.map((w) => <div key={w}>⚠ {w}</div>)}
        </div>
      )}
      <PageHeader
        title="สตูดิโอ"
        subtitle={`${draft.title} · ${total} ช็อต · ประมาณ ${draft.duration} วินาที`}
        actions={<Button variant="primary" onClick={() => nav('/render')}>ไปศูนย์เรนเดอร์</Button>}
      />

      <SaveBar />
      {draft.projectId && <ProjectVersions projectId={draft.projectId} />}
      <StudioStats />
      <StudioToolbar idx={cur} setIdx={setIdx} />

      {/* ฟิล์มสตริป: เลือกช็อตที่จะแก้ */}
      <Panel title="ไทม์ไลน์" hint={`ช็อต ${cur + 1} จาก ${total}`} className="mb-6" bodyClassName="px-4 pb-4 pt-4 sm:px-6 sm:pb-6">
        <ol className="no-scrollbar -mx-1 flex gap-3 overflow-x-auto px-1 pb-1 pt-1">
          {draft.shots.map((s, i) => {
            const sc = scenes.find((x) => x.id === s.bg)
            return (
              <li key={s.id} className="shrink-0">
                <button
                  onClick={() => setIdx(i)}
                  aria-current={i === cur ? 'true' : undefined}
                  className={cn(
                    'w-32 overflow-hidden rounded-[16px] bg-white text-left transition',
                    i === cur ? 'ring-2 ring-gold-500 ring-offset-2 ring-offset-ink-800' : 'opacity-80 hover:opacity-100',
                  )}
                >
                  <div
                    className="flex h-16 items-center justify-center gap-0.5 text-xl"
                    style={{ background: `linear-gradient(180deg, ${sc?.from ?? '#333'}, ${sc?.to ?? '#111'})` }}
                  >
                    {s.items.slice(0, 3).map((id) => (
                      <span key={id}>{characters.find((c) => c.id === id)?.emoji}</span>
                    ))}
                  </div>
                  <div className="px-2.5 py-2">
                    <div className="text-[11px] tabular-nums text-ink-400">{i + 1}</div>
                    <div className="line-clamp-1 text-[12px] text-ink-100">{s.say.replace('|', ' ')}</div>
                  </div>
                </button>
              </li>
            )
          })}
        </ol>
      </Panel>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(300px,380px)_minmax(0,1fr)]">
        {/* ซ้าย: เวทีพรีวิวติดหน้าจอ */}
        <div className="mx-auto w-full max-w-[380px] min-w-0 space-y-4 lg:sticky lg:top-[124px] lg:max-w-none">
          <div className="rounded-card bg-ink-800 p-4 sm:p-5">
            <MoviePreview key={draft.projectId ?? 'draft'} id={draft.projectId ?? 'draft'} production={production!} index={cur} onIndex={setIdx} audio={audio.transport} onProductionUpdated={(p) => updateProduction(current => ({ ...current, vector: p.vector, directorPackage: p.directorPackage, meta: { ...current.meta, quality: p.meta.quality, audit: p.meta.audit } }))} />
          </div>
          <div className="flex items-center justify-between gap-2">
            <Button size="sm" icon={ChevronLeft} disabled={cur === 0} onClick={() => setIdx(cur - 1)} aria-label="ช็อตก่อนหน้า" />
            <span className="text-center text-[13px] text-ink-400">ช็อต {cur + 1} จาก {total} · ประมาณ {secPerShot.toFixed(1)} วินาที</span>
            <Button size="sm" icon={ChevronRight} disabled={cur >= total - 1} onClick={() => setIdx(cur + 1)} aria-label="ช็อตถัดไป" />
          </div>
        </div>

        {/* ขวา: โต๊ะทำงานแบบแท็บ (ทุกแท็บคงอยู่ในหน้า แค่ซ่อน เพื่อไม่ให้สถานะหาย) */}
        <div className="min-w-0 space-y-5">
          <Tabs<Tab> value={tab} onChange={setTab} options={[
            { value: 'shot', label: `ช็อต ${cur + 1}`, icon: SlidersHorizontal },
            { value: 'audio', label: 'เสียง', icon: Volume2 },
            { value: 'tools', label: 'เครื่องมือ', icon: Wrench },
            { value: 'export', label: 'ส่งออก', icon: Download },
          ]} />

          <div className={tab === 'shot' ? 'space-y-5' : 'hidden'}>
            <Panel title="ตั้งค่าช็อต" hint="แก้คำบรรยาย ฉาก มุมภาพ และกล้อง">
              <div className="space-y-4">
                <Field label="คำบรรยาย (ใช้ | แบ่งท่อน)">
                  <textarea className="field min-h-[84px] resize-y" value={shot.say} onChange={(e) => updateShot(shot.id, { say: e.target.value })} />
                  <div className="mt-1.5"><ShotCounter say={shot.say} sec={secPerShot} /></div>
                </Field>
                <Field label="ฉาก">
                  <select className="field" value={shot.bg} onChange={(e) => updateShot(shot.id, { bg: e.target.value })}>
                    {scenes.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.id}</option>)}
                  </select>
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="มุมภาพ">
                    <select className="field" value={shot.view} onChange={(e) => updateShot(shot.id, { view: e.target.value as Shot['view'] })}>
                      {views.map((v) => <option key={v} value={v}>{viewLabel[v]}</option>)}
                    </select>
                  </Field>
                  <Field label="กล้อง">
                    <select className="field" value={shot.cam} onChange={(e) => updateShot(shot.id, { cam: e.target.value as Shot['cam'] })}>
                      {cams.map((c) => <option key={c} value={c}>{camLabel[c]}</option>)}
                    </select>
                  </Field>
                </div>
              </div>
            </Panel>

            <Panel title="ของในฉาก" hint={`${shot.items.length} รายการในช็อตนี้`}>
              <div className="space-y-4">
                <select aria-label="เพิ่มของในฉาก" className="field" value="" onChange={(e) => e.target.value && toggleItem(e.target.value)}>
                  <option value="">+ เพิ่มของในฉาก</option>
                  {characters.filter((c) => !shot.items.includes(c.id)).map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}
                </select>
                {shot.items.length === 0 ? (
                  <p className="text-[14px] text-ink-400">ยังไม่มีของในช็อตนี้</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {shot.items.map((id) => {
                      const c = characters.find((x) => x.id === id)
                      return (
                        <button key={id} type="button" onClick={() => toggleItem(id)} aria-label={`เอา ${c?.name ?? id} ออก`}
                          className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-[14px] text-ink-100 transition hover:bg-[#ff3b30]/10 hover:text-[#d70015]">
                          <span>{c?.emoji}</span>{c?.name ?? id}<X size={13} />
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            </Panel>
          </div>

          <div className={tab === 'audio' ? '' : 'hidden'}>
            <AudioBoundary>
              <AudioPanel a={audio} base={base!} />
            </AudioBoundary>
          </div>

          <div className={tab === 'tools' ? '' : 'hidden'}>
            <StudioBatchPanel />
          </div>

          <div className={tab === 'export' ? '' : 'hidden'}>
            <AudioBoundary>
              <ExportPanel audio={audio} title={draft.title} projectId={draft.projectId ?? 'draft'} base={base} />
            </AudioBoundary>
          </div>
        </div>
      </div>
    </Container>
  )
}
