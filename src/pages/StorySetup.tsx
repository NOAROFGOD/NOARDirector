import { useNavigate } from 'react-router-dom'
import { Check, ClipboardCopy, Plus, Trash2 } from 'lucide-react'
import { Badge, Button, Container, EmptyState, Field, PageHeader, Panel, Progress, cn } from '../components/ui'
import { genres, scenes } from '../data/mock'
import { SaveBar } from '../components/ProjectTools'
import { useDraft } from '../store'
import { useToast } from '../lib/toast'
import { copyText } from '../lib/prefs'
import type { Genre } from '../types'

type Check = { ok: boolean; label: string }

/** เช็กลิสต์ความพร้อม: แบบเต็ม (แถบข้าง) และแบบย่อ (มือถือ) */
function Readiness({ checks, compact }: { checks: Check[]; compact?: boolean }) {
  const done = checks.filter((c) => c.ok).length
  const all = done === checks.length
  if (compact) {
    return (
      <div className="rounded-tile bg-ink-800 p-5 xl:hidden">
        <div className="mb-3 flex items-center justify-between text-[14px]">
          <span className="font-semibold text-ink-100">ความพร้อมก่อนเข้าสตูดิโอ</span>
          <span className={all ? 'font-semibold text-[#1d7a36]' : 'text-ink-400'}>{done}/{checks.length}</span>
        </div>
        <Progress value={(done / checks.length) * 100} tone={all ? 'green' : 'gold'} />
        {!all && <p className="mt-3 text-[13px] text-ink-400">ยังขาด: {checks.filter((c) => !c.ok).map((c) => c.label).join(', ')}</p>}
      </div>
    )
  }
  return (
    <Panel title="ความพร้อมก่อนเข้าสตูดิโอ" hint={`พร้อมแล้ว ${done} จาก ${checks.length}`} className="hidden xl:block">
      <Progress value={(done / checks.length) * 100} tone={all ? 'green' : 'gold'} />
      <ul className="mt-5 space-y-3">
        {checks.map((c) => (
          <li key={c.label} className="flex items-center gap-3 text-[15px]">
            <span className={cn('grid h-5 w-5 shrink-0 place-items-center rounded-full', c.ok ? 'bg-[#34c759] text-white' : 'bg-ink-600/70 text-transparent')}>
              <Check size={12} strokeWidth={3} />
            </span>
            <span className={c.ok ? 'text-ink-100' : 'text-ink-400'}>{c.label}</span>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

export default function StorySetup() {
  const nav = useNavigate()
  const { draft, patch, updateShot, addShot, removeShot } = useDraft()
  const toast = useToast()

  const checks: Check[] = [
    { ok: draft.title.trim().length > 0, label: 'มีชื่อเรื่อง' },
    { ok: draft.hook.trim().length > 0, label: 'มีประโยคเปิด (Hook)' },
    { ok: draft.shots.length >= 4, label: 'อย่างน้อย 4 ช็อต' },
    { ok: draft.shots.every((s) => s.say.trim().length > 0), label: 'ทุกช็อตมีคำบรรยาย' },
    { ok: draft.caption.trim().length > 0, label: 'มีแคปชันโพสต์' },
  ]
  const totalSec = draft.shots.reduce((a, s) => a + (s.sec ?? 0), 0)

  return (
    <Container wide className="pb-20">
      <PageHeader
        title={draft.title.trim() || 'บทและช็อต'}
        subtitle="ตั้งชื่อเรื่อง เขียนบท และแบ่งช็อต หนึ่งช็อตคือหนึ่งประโยคสั้นและหนึ่งภาพ"
        actions={<Button variant="primary" onClick={() => nav('/studio')}>ไปสตูดิโอ</Button>}
      />

      <SaveBar />

      {draft.production && (
        <div className="-mt-3 mb-6 flex flex-wrap items-center gap-2">
          {draft.production.meta.source === 'user'
            ? <Badge tone="iris">บทของคุณ · AI ไม่แก้บทพูด</Badge>
            : <Badge tone="gold">เขียนโดย AI · GPT-OSS + Muse Ember + DeepSeek 1214</Badge>}
          {typeof draft.production.meta.quality?.score === 'number' && <Badge tone={draft.production.meta.quality.score >= 80 ? 'green' : 'gold'}>SVG QA {draft.production.meta.quality.score}/100 · {draft.production.meta.quality.rasterAudit ? 'Muse raster audit' : draft.production.meta.quality.visualAudit ? 'Muse source audit' : 'Code audit'}</Badge>}
        </div>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* ซ้าย: รายการช็อต (งานหลักของหน้านี้) */}
        <div className="min-w-0 space-y-4">
          <Readiness checks={checks} compact />
          <Panel
            title={`ช็อต ${draft.shots.length} รายการ`}
            hint={`ใช้ | แบ่งท่อนคำบรรยาย ท่อนละไม่เกินราว 22 ตัวอักษร${totalSec ? ` · รวมประมาณ ${Math.round(totalSec)} วินาที` : ''}`}
            action={<Button size="sm" icon={Plus} onClick={addShot}>เพิ่มช็อต</Button>}
            bodyClassName="p-3 sm:p-5"
          >
            {draft.shots.length === 0 ? (
              <EmptyState title="ยังไม่มีช็อต" hint="กดเพิ่มช็อตเพื่อเริ่มเขียนบท" action={<Button icon={Plus} onClick={addShot}>เพิ่มช็อต</Button>} />
            ) : (
              <ol className="space-y-3">
                {draft.shots.map((s, i) => {
                  const sc = scenes.find((x) => x.id === s.bg)
                  const who = s.speaker && s.speaker !== 'narrator' ? draft.production?.characters.find((c) => c.model === s.speaker)?.name : undefined
                  return (
                    <li key={s.id} className="flex overflow-hidden rounded-[18px] bg-white transition focus-within:shadow-glow">
                      <div aria-hidden className="w-2 shrink-0" style={{ background: `linear-gradient(180deg, ${sc?.from ?? '#86868b'}, ${sc?.to ?? '#515154'})` }} />
                      <div className="flex min-w-0 flex-1 items-start gap-3 p-3 sm:p-4">
                        <span className="mt-2.5 w-6 shrink-0 text-center text-[13px] font-semibold tabular-nums text-ink-400">{i + 1}</span>
                        <div className="min-w-0 flex-1 space-y-2.5">
                          <input aria-label={`คำบรรยายช็อต ${i + 1}`} className="field !bg-ink-800 !border-transparent focus:!bg-white focus:!border-gold-500" value={s.say} onChange={(e) => updateShot(s.id, { say: e.target.value })} />
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                            <select aria-label={`ฉากช็อต ${i + 1}`} className="field !w-auto min-w-0 max-w-full flex-1 !py-1.5 !text-[14px] sm:max-w-[16rem] sm:flex-none" value={s.bg} onChange={(e) => updateShot(s.id, { bg: e.target.value })}>
                              {scenes.map((x) => <option key={x.id} value={x.id}>{x.name} · {x.id}</option>)}
                            </select>
                            {s.sec !== undefined && <span className="text-[12px] tabular-nums text-ink-400">{s.sec.toFixed(1)} วินาที</span>}
                            {who && <span className="text-[12px] font-medium text-iris-300">{who}</span>}
                          </div>
                        </div>
                        <button onClick={() => removeShot(s.id)} aria-label={`ลบช็อต ${i + 1}`}
                          className="mt-1 grid h-9 w-9 place-items-center rounded-full text-ink-400 transition hover:bg-[#ff3b30]/10 hover:text-[#d70015]"><Trash2 size={16} /></button>
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </Panel>
        </div>

        {/* ขวา: ความพร้อม + ข้อมูลเรื่อง */}
        <aside className="space-y-4 xl:sticky xl:top-[124px]">
          <Readiness checks={checks} />
          <Panel title="ข้อมูลเรื่อง" hint="ชื่อ แนว น้ำเสียง และข้อความโพสต์">
            <div className="space-y-4">
              <Field label="ชื่อเรื่อง">
                <input className="field" value={draft.title} onChange={(e) => patch({ title: e.target.value })} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
                <Field label="แนวเรื่อง">
                  <select className="field" value={draft.genre} onChange={(e) => patch({ genre: e.target.value as Genre })}>
                    {genres.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                  </select>
                </Field>
                <Field label="น้ำเสียง">
                  <input className="field" value={draft.tone} onChange={(e) => patch({ tone: e.target.value })} />
                </Field>
              </div>
              <Field label="ประโยคเปิด (Hook)">
                <input className="field" value={draft.hook} onChange={(e) => patch({ hook: e.target.value })} />
              </Field>
              <Field label="แคปชันโพสต์">
                <textarea className="field min-h-[96px] resize-y" value={draft.caption} onChange={(e) => patch({ caption: e.target.value })} />
              </Field>
              {draft.hashtags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {draft.hashtags.map((h) => <Badge key={h} tone="iris">{h}</Badge>)}
                </div>
              )}
              <button type="button" onClick={async () => toast((await copyText([draft.caption.trim(), draft.hashtags.join(' ')].filter(Boolean).join('\n\n'))) ? 'คัดลอกแคปชันและแฮชแท็กแล้ว' : 'คัดลอกไม่สำเร็จ', 'ok')}
                className="inline-flex items-center gap-1.5 text-[14px] text-gold-300 hover:underline"><ClipboardCopy size={14} />คัดลอกแคปชัน + แฮชแท็ก</button>
            </div>
          </Panel>
        </aside>
      </div>
    </Container>
  )
}
