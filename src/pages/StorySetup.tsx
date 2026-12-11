import { useNavigate } from 'react-router-dom'
import { ArrowRight, Plus, Trash2 } from 'lucide-react'
import { Badge, Button, Card, Field, PageHeader, cn } from '../components/ui'
import { genres, scenes } from '../data/mock'
import { SaveBar } from '../components/ProjectTools'
import { useDraft } from '../store'
import type { Genre } from '../types'

export default function StorySetup() {
  const nav = useNavigate()
  const { draft, patch, updateShot, addShot, removeShot } = useDraft()

  const checks = [
    { ok: draft.title.trim().length > 0, label: 'มีชื่อเรื่อง' },
    { ok: draft.hook.trim().length > 0, label: 'มีประโยคเปิด (Hook)' },
    { ok: draft.shots.length >= 4, label: 'อย่างน้อย 4 ช็อต' },
    { ok: draft.shots.every((s) => s.say.trim().length > 0), label: 'ทุกช็อตมีคำบรรยาย' },
    { ok: draft.caption.trim().length > 0, label: 'มีแคปชันโพสต์' },
  ]
  const done = checks.filter((c) => c.ok).length

  return (
    <>
      <PageHeader
        title="Story Setup"
        subtitle="ตั้งชื่อเรื่อง บท และแบ่งช็อต หนึ่งช็อตคือหนึ่งประโยคสั้นและหนึ่งภาพ"
        actions={
          <Button variant="primary" onClick={() => nav('/studio')}>
            ไป Movie Studio <ArrowRight size={16} />
          </Button>
        }
      />

      <SaveBar />

      {draft.production && (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-ink-400">
          {draft.production.meta.source === 'user'
            ? <Badge tone="iris">USER SCRIPT · บทของคุณ AI ไม่แก้บทพูด</Badge>
            : <Badge tone="gold">AI CREATOR · Gemma 4 + GLM</Badge>}
          {draft.production.meta.neurons && (
            <span>
              ใช้ AI {draft.production.meta.neurons.spent.toLocaleString()} / {draft.production.meta.neurons.budget.toLocaleString()} Neurons
              {draft.production.meta.source !== 'user' && ' (+ ขั้นถามรายละเอียด ≤ 60)'}
            </span>
          )}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card className="space-y-5 p-6">
            <h3 className="font-medium text-white">ข้อมูลเรื่อง</h3>
            <Field label="ชื่อเรื่อง">
              <input className="field" value={draft.title} onChange={(e) => patch({ title: e.target.value })} />
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="แนวเรื่อง">
                <select
                  className="field"
                  value={draft.genre}
                  onChange={(e) => patch({ genre: e.target.value as Genre })}
                >
                  {genres.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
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
              <textarea
                className="field min-h-[80px] resize-y"
                value={draft.caption}
                onChange={(e) => patch({ caption: e.target.value })}
              />
            </Field>
            <div className="flex flex-wrap gap-2">
              {draft.hashtags.map((h) => (
                <Badge key={h} tone="iris">
                  {h}
                </Badge>
              ))}
            </div>
          </Card>

          <Card className="p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-medium text-white">
                ช็อต <span className="text-ink-400">({draft.shots.length})</span>
              </h3>
              <Button size="sm" icon={Plus} onClick={addShot}>
                เพิ่มช็อต
              </Button>
            </div>
            <p className="mb-4 text-xs text-ink-400">ใช้ | แบ่งท่อนคำบรรยาย ท่อนละไม่เกินราว 22 ตัวอักษร</p>
            <ol className="space-y-3">
              {draft.shots.map((s, i) => (
                <li key={s.id} className="flex items-start gap-3 rounded-xl border border-ink-700 bg-ink-850/70 p-3">
                  <span className="mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-gold-400/10 text-xs font-semibold text-gold-300">
                    {i + 1}
                  </span>
                  <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-[1fr_190px]">
                    <input
                      className="field"
                      value={s.say}
                      onChange={(e) => updateShot(s.id, { say: e.target.value })}
                    />
                    <select
                      className="field"
                      value={s.bg}
                      onChange={(e) => updateShot(s.id, { bg: e.target.value })}
                    >
                      {scenes.map((sc) => (
                        <option key={sc.id} value={sc.id}>
                          {sc.name} · {sc.id}
                        </option>
                      ))}
                    </select>
                  </div>
                  {s.sec !== undefined && (
                    <div className="mt-2 shrink-0 text-right text-[11px] text-ink-400">
                      {s.sec.toFixed(1)} วิ
                      {s.speaker && s.speaker !== 'narrator' && (
                        <div className="text-iris-300">{draft.production?.characters.find((c) => c.model === s.speaker)?.name}</div>
                      )}
                    </div>
                  )}
                  <button
                    onClick={() => removeShot(s.id)}
                    aria-label="ลบช็อต"
                    className={cn('mt-1.5 rounded-lg p-2 text-ink-400 transition hover:bg-red-500/10 hover:text-red-300')}
                  >
                    <Trash2 size={16} />
                  </button>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <Card className="h-fit p-6 xl:sticky xl:top-8">
          <h3 className="font-medium text-white">เช็กลิสต์ก่อนเข้าสตูดิโอ</h3>
          <p className="mt-1 text-xs text-ink-400">
            พร้อมแล้ว {done} / {checks.length}
          </p>
          <ul className="mt-4 space-y-2.5">
            {checks.map((c) => (
              <li key={c.label} className="flex items-center gap-2.5 text-sm">
                <span
                  className={cn(
                    'grid h-5 w-5 place-items-center rounded-full text-[11px]',
                    c.ok ? 'bg-emerald-500/20 text-emerald-300' : 'bg-ink-700 text-ink-400',
                  )}
                >
                  {c.ok ? '✓' : '·'}
                </span>
                <span className={c.ok ? 'text-ink-100' : 'text-ink-400'}>{c.label}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  )
}
