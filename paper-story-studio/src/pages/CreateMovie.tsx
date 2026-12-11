import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, FileText, MessageCircleQuestion, Sparkles, Wand2 } from 'lucide-react'
import { Button, Card, Chip, Field, PageHeader, Progress, Segmented, cn } from '../components/ui'
import { askQuestions, generate, toDraft, type GenerateProgress } from '../api'
import { genres } from '../data/mock'
import { useDraft } from '../store'
import {
  SCRIPT_MAX, SCRIPT_MIN, answersToBrief, readSeconds, splitScript,
  type DirectorQuestion, type DirectorRequest,
} from '../../shared/director'
import { STORY_BUDGET } from '../../shared/budget'
import type { Genre } from '../types'
import { LEMO_STYLES } from '../../shared/lemo-styles'

const musics = [
  { v: 'auto', l: 'อัตโนมัติ (ตามฉาก)' },
  { v: 'calm', l: 'สงบ' },
  { v: 'mystery', l: 'ลึกลับ' },
  { v: 'tense', l: 'ตึงเครียด' },
  { v: 'wonder', l: 'น่าอัศจรรย์' },
  { v: 'happy', l: 'สนุกสนาน' },
  { v: 'sad', l: 'เศร้า' },
  { v: 'epic', l: 'ยิ่งใหญ่' },
  { v: 'none', l: 'ไม่ใช้ดนตรี' },
]

type Mode = 'ai' | 'user'
const SCRIPT_EXAMPLE = `# ฉากที่ 1 หมู่บ้านยามค่ำ
ผู้บรรยาย: คืนนั้นดวงจันทร์หายไปจากฟ้า
ต้น: ยาย! ดวงจันทร์ไปไหนแล้วครับ
(ยายลูบหัวต้นเบาๆ)
ยาย: ใจเย็นๆ หลานรัก พรุ่งนี้มันก็กลับมา`

export default function CreateMovie() {
  const nav = useNavigate()
  const { draft, setDraft } = useDraft()
  const [mode, setMode] = useState<Mode>(() => {
    try { return localStorage.getItem('noar.createMode') === 'user' ? 'user' : 'ai' } catch { return 'ai' }
  })
  const [genre, setGenre] = useState<Genre>(draft.genre)
  const [topic, setTopic] = useState('')
  const [extra, setExtra] = useState('')
  const [title, setTitle] = useState('')
  const [script, setScript] = useState('')
  const [voice, setVoice] = useState<'male' | 'female'>(draft.voice)
  const [music, setMusic] = useState(draft.music)
  const [styleId, setStyleId] = useState('auto')
  const selectedStyle = LEMO_STYLES.find((s) => s.id === styleId)

  // ขั้น AI ถามรายละเอียดบท (โหมด AI CREATOR)
  const [questions, setQuestions] = useState<DirectorQuestion[] | null>(null)
  const [answers, setAnswers] = useState<string[]>([])
  const [asking, setAsking] = useState(false)

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [progress, setProgress] = useState<GenerateProgress>({})
  const [secs, setSecs] = useState(0)
  useEffect(() => {
    if (!busy) return
    const t = setInterval(() => setSecs((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [busy])
  useEffect(() => { try { localStorage.setItem('noar.createMode', mode) } catch { /* ไม่จำ */ } }, [mode])

  // พรีวิวการแบ่งบท (คำนวณในเครื่องด้วยตัวตัดเดียวกับเซิร์ฟเวอร์ ไม่เรียก AI)
  const parsed = useMemo(() => {
    if (mode !== 'user' || script.trim().length < SCRIPT_MIN) return null
    try {
      const segs = splitScript(script)
      const names = [...new Set(segs.map((s) => s.who).filter(Boolean))] as string[]
      return { segs, names, sec: Math.round(segs.reduce((a, s) => a + readSeconds(s.say), 0)), error: '' }
    } catch (e) {
      return { segs: [], names: [], sec: 0, error: e instanceof Error ? e.message : 'แบ่งบทไม่ได้' }
    }
  }, [mode, script])

  const base = { genre, voice, music, brand: draft.brand, styleId, styleLabel: selectedStyle ? `${selectedStyle.th} (${selectedStyle.en})` : 'อัตโนมัติ (Automatic)' }
  const aiReady = topic.trim().length > 3 && !busy && !asking
  const userReady = !!parsed && !parsed.error && parsed.segs.length > 0 && script.length <= SCRIPT_MAX && !busy

  const ask = async () => {
    setAsking(true)
    setError('')
    try {
      const r = await askQuestions({ ...base, topic: topic.trim(), brief: extra.trim() })
      if (!r.questions.length) { // ข้อมูลพอแล้ว ไม่ต้องถาม เริ่มสร้างเลย
        setAsking(false)
        run({ ...base, topic: topic.trim(), brief: extra.trim() })
        return
      }
      setQuestions(r.questions)
      setAnswers(r.questions.map(() => ''))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'เกิดข้อผิดพลาด')
    } finally {
      setAsking(false)
    }
  }

  const run = async (req: DirectorRequest) => {
    setBusy(true)
    setError('')
    setProgress({})
    setSecs(0)
    try {
      const r = await generate(req, (p) => setProgress((o) => ({ ...o, ...p })))
      setDraft(toDraft(r.id, r.production))
      if (r.warnings.length) console.warn(r.warnings)
      nav('/story')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'เกิดข้อผิดพลาด')
      setBusy(false)
    }
  }

  const submitAi = () => {
    const brief = [extra.trim(), questions ? answersToBrief(questions, answers) : ''].filter(Boolean).join(' / ')
    run({ ...base, topic: topic.trim(), brief })
  }
  const submitUser = () => run({ ...base, source: 'user', topic: title.trim(), script })

  const total = mode === 'user' ? parsed?.segs.length || 1 : 28
  const shots = progress.shots ?? 0
  const visuals = progress.visuals ?? 0
  const pct = progress.stage === 'review' ? 97 : progress.stage === 'assistant' ? 92 : progress.stage === 'visual' ? Math.min(90, 55 + (visuals / total) * 35) : progress.stage === 'creator' ? Math.min(50, shots ? 10 + (shots / total) * 40 : 12) : shots ? Math.min(50, 10 + (shots / total) * 40) : 5
  const label = progress.detail || (progress.stage === 'visual'
    ? `ผู้กำกับภาพกำลังจัดฉากและมุมกล้อง ${visuals} จาก ${total} ช็อต`
    : progress.stage === 'assistant'
    ? 'GPT Creative Director กำลังวิจารณ์และยกระดับภาพ'
    : progress.stage === 'review'
      ? 'NOAR Quality Gate กำลังตรวจความพร้อม'
      : !shots
        ? (mode === 'user' ? 'Gemma กำลังอ่านบทของคุณ' : 'Gemma กำลังวางโครงเรื่อง')
        : shots < total
          ? (mode === 'user' ? `จัดภาพแล้ว ${shots} จาก ${total} ช็อต` : `เขียนแล้ว ${shots} จากประมาณ ${total} ช็อต`)
          : 'กำลังตรวจและบันทึก')
  const modelLabel = progress.model?.includes('gemma') ? 'GEMMA 4' : progress.model?.includes('glm') ? 'GLM CREATIVE DIRECTOR' : progress.model || 'NOAR AI'


  const settings = (
    <div className="grid grid-cols-[auto_1fr] gap-3">
      <Field label="เสียงบรรยาย">
        <Segmented value={voice} onChange={setVoice} options={[{ value: 'male', label: 'ชาย' }, { value: 'female', label: 'หญิง' }]} />
      </Field>
      <Field label="ดนตรี">
        <select className="field" value={music} onChange={(e) => setMusic(e.target.value)}>
          {musics.map((m) => <option key={m.v} value={m.v}>{m.l}</option>)}
        </select>
      </Field>
    </div>
  )

  return (
    <>
      <PageHeader title="สร้างหนังใหม่" />

      <div className="mx-auto max-w-xl space-y-3">
        <div role="tablist" aria-label="โหมดสร้างหนัง" className="grid grid-cols-2 gap-2">
          {([
            { v: 'ai', icon: Sparkles, t: 'AI CREATOR', d: 'Gemma 4 เขียนบทและเนื้อเรื่อง GLM ช่วยกำกับ' },
            { v: 'user', icon: FileText, t: 'USER SCRIPT', d: 'ใส่บทเอง AI จัดฉาก ภาพ เสียง ไม่แตะบท' },
          ] as const).map((m) => (
            <button
              key={m.v}
              role="tab"
              aria-selected={mode === m.v}
              disabled={busy}
              onClick={() => { setMode(m.v); setError('') }}
              className={cn(
                'rounded-xl border p-3 text-left transition',
                mode === m.v ? 'border-gold-400/60 bg-gold-400/10' : 'border-ink-700 bg-ink-850/70 hover:border-ink-500',
              )}
            >
              <div className={cn('flex items-center gap-1.5 text-sm font-semibold', mode === m.v ? 'text-gold-300' : 'text-white')}>
                <m.icon size={15} /> {m.t}
              </div>
              <p className="mt-1 text-[11px] leading-snug text-ink-400">{m.d}</p>
            </button>
          ))}
        </div>

        <Card className="space-y-3 p-4">
          <Field label="แนวเรื่อง">
            <select className="field" value={genre} onChange={(e) => setGenre(e.target.value as Genre)}>
              {genres.map((g) => <option key={g.id} value={g.id}>{g.emoji} {g.name}</option>)}
            </select>
          </Field>

          <div className="rounded-xl border border-gold-400/20 bg-gradient-to-br from-gold-400/[0.09] via-ink-900/70 to-ink-950 p-3 shadow-inner">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-gold-200">✦ สไตล์ภาพ</p>
                <p className="mt-0.5 text-[11px] text-ink-400">เลือกภาษาภาพสำหรับทั้งเรื่อง · มีให้เลือก 100 รูปแบบ</p>
              </div>
              <span className="rounded-full border border-gold-300/20 bg-gold-300/10 px-2 py-1 text-[10px] text-gold-200">100 STYLES</span>
            </div>
            <select aria-label="เลือกสไตล์ภาพ" className="field border-gold-400/30 bg-ink-950/90 focus:border-gold-300" value={styleId} onChange={(e) => setStyleId(e.target.value)}>
              <option value="auto">✨ อัตโนมัติ — ให้ AI เลือกสไตล์ที่เหมาะกับเรื่อง</option>
              {Object.entries(LEMO_STYLES.reduce<Record<string, typeof LEMO_STYLES>>((acc, item) => { (acc[item.category] ||= []).push(item); return acc }, {})).map(([category, items]) => (
                <optgroup key={category} label={category}>
                  {items.map((item) => <option key={item.id} value={item.id}>{item.th} · {item.en}</option>)}
                </optgroup>
              ))}
            </select>
            {selectedStyle ? (
              <div className="mt-2 rounded-lg border border-ink-700/80 bg-ink-950/60 px-3 py-2">
                <div className="flex flex-wrap items-center gap-2"><span className="text-xs font-semibold text-white">{selectedStyle.th}</span><span className="text-[10px] text-ink-500">{selectedStyle.en}</span><span className="ml-auto rounded-full bg-ink-800 px-2 py-0.5 text-[10px] text-iris-200">{selectedStyle.category}</span></div>
                <p className="mt-1 text-[11px] leading-relaxed text-ink-300">เหมาะกับ: {selectedStyle.uses.join(' · ')}</p>
              </div>
            ) : <p className="mt-2 text-[11px] text-ink-400">ระบบจะวิเคราะห์แนวเรื่องและเลือกภาษาภาพที่เหมาะสมให้โดยอัตโนมัติ</p>}
          </div>

          {mode === 'ai' ? (
            <Field label="หัวข้อ / ไอเดียหลัก">
              <textarea className="field resize-y" rows={2} maxLength={300} placeholder="เช่น ถ้าโลกหยุดหมุน 1 วินาที จะเกิดอะไรขึ้น" value={topic}
                onChange={(e) => { setTopic(e.target.value); setQuestions(null) }} />
            </Field>
          ) : (
            <>
              <Field label="ชื่อเรื่อง (ไม่บังคับ ถ้าว่าง AI ตั้งให้จากบท)">
                <input className="field" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />
              </Field>
              <Field label={`บทของคุณ (${script.length.toLocaleString()}/${SCRIPT_MAX.toLocaleString()} ตัวอักษร)`}>
                <textarea
                  className="field min-h-[220px] resize-y font-[inherit] leading-relaxed"
                  maxLength={SCRIPT_MAX}
                  placeholder={SCRIPT_EXAMPLE}
                  value={script}
                  onChange={(e) => setScript(e.target.value)}
                />
              </Field>
              <p className="text-[11px] leading-relaxed text-ink-400">
                เขียน <b className="text-ink-200">ชื่อ: บทพูด</b> สำหรับตัวละคร, บรรทัดธรรมดา = ผู้บรรยาย, <b className="text-ink-200">(วงเล็บ)</b> = คำกำกับ (ไม่ถูกพากย์),{' '}
                <b className="text-ink-200"># ฉาก…</b> หรือ <b className="text-ink-200">ฉากที่ 1</b> = หัวฉาก — AI ห้ามแก้เนื้อเรื่องหรือบทพูด ระบบตรวจทุกตัวอักษรก่อนบันทึก
              </p>
              {parsed && (
                <div className={cn('rounded-lg border px-3 py-2 text-xs', parsed.error ? 'border-red-500/40 text-red-300' : 'border-ink-700 text-ink-300')}>
                  {parsed.error || (
                    <>
                      แบ่งได้ <b className="text-white">{parsed.segs.length}</b> ช็อต · ยาวประมาณ <b className="text-white">{parsed.sec}</b> วินาที ·{' '}
                      {parsed.names.length ? <>ตัวละคร: <span className="text-iris-300">{parsed.names.join(', ')}</span></> : 'ผู้บรรยายคนเดียว'}
                    </>
                  )}
                </div>
              )}
            </>
          )}
          {settings}
        </Card>

        {mode === 'ai' && (
          <Card className="space-y-3 p-4">
            <Field label="ข้อเท็จจริง / ชื่อ / สิ่งที่ห้ามมี (ไม่บังคับ)">
              <textarea className="field resize-y" rows={2} maxLength={300} placeholder="ใส่เฉพาะข้อมูลที่ต้องการให้ใช้หรือห้ามใช้" value={extra} onChange={(e) => setExtra(e.target.value)} />
            </Field>

            {questions && (
              <div className="space-y-3 border-t border-ink-700 pt-3">
                <p className="flex items-center gap-1.5 text-sm font-medium text-white"><MessageCircleQuestion size={15} className="text-gold-300" /> ผู้กำกับอยากรู้เพิ่ม (ตอบเฉพาะข้อที่อยากกำหนด)</p>
                {questions.map((q, i) => (
                  <div key={q.q} className="space-y-1.5">
                    <p className="text-xs text-ink-200">{i + 1}. {q.q}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {q.options.map((o) => (
                        <Chip key={o} active={answers[i] === o} onClick={() => setAnswers((a) => a.map((x, j) => (j === i ? (x === o ? '' : o) : x)))}>{o}</Chip>
                      ))}
                    </div>
                    <input className="field text-xs" maxLength={120} placeholder="หรือพิมพ์คำตอบเอง" value={q.options.includes(answers[i]) ? '' : answers[i] ?? ''}
                      onChange={(e) => setAnswers((a) => a.map((x, j) => (j === i ? e.target.value : x)))} />
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        {mode === 'ai' ? (
          questions ? (
            <div className="grid grid-cols-[auto_1fr] gap-2">
              <Button icon={ArrowLeft} disabled={busy} onClick={() => setQuestions(null)}>แก้หัวข้อ</Button>
              <Button variant="primary" icon={Wand2} disabled={!aiReady} onClick={submitAi}>{busy ? 'AI กำลังเขียนบท…' : 'ให้ AI สร้างบท'}</Button>
            </div>
          ) : (
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <Button variant="primary" icon={MessageCircleQuestion} disabled={!aiReady} onClick={ask}>{asking ? 'ผู้กำกับกำลังคิดคำถาม…' : 'ถัดไป: ให้ AI ถามรายละเอียดบท'}</Button>
              <Button icon={Wand2} disabled={!aiReady} onClick={submitAi} title="ข้ามคำถาม สร้างบททันที">ข้าม</Button>
            </div>
          )
        ) : (
          <Button variant="primary" icon={Wand2} className="w-full" disabled={!userReady} onClick={submitUser}>
            {busy ? 'AI กำลังจัดฉาก…' : 'ให้ AI จัดฉาก ตัวละคร กล้อง อารมณ์'}
          </Button>
        )}

        {busy && (
          <div role="status" aria-live="polite" className="overflow-hidden rounded-xl border border-gold-400/25 bg-ink-950/90 p-3 shadow-lg shadow-black/20">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-gold-300"><Sparkles size={14} /> NOAR AI DIRECTOR HUD</div>
              <span className="rounded-full border border-gold-400/20 bg-gold-400/10 px-2 py-0.5 text-[10px] text-gold-200">{modelLabel}</span>
            </div>
            <Progress value={pct} />
            <div className="mt-2 flex items-start justify-between gap-3 text-[11px] text-ink-200">
              <p className="min-w-0 leading-relaxed">{label}</p>
              <span className="shrink-0 tabular-nums text-ink-400">{Math.round(pct)}%</span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-[10px]">
              <div className={`rounded-lg px-1.5 py-1 ${['creator','visual','assistant','review'].includes(progress.stage || '') ? 'bg-gold-400/10 text-gold-200' : 'bg-ink-800 text-ink-400'}`}>① คิดเรื่อง</div>
              <div className={`rounded-lg px-1.5 py-1 ${['visual','assistant','review'].includes(progress.stage || '') ? 'bg-gold-400/10 text-gold-200' : 'bg-ink-800 text-ink-400'}`}>② กำกับภาพ</div>
              <div className={`rounded-lg px-1.5 py-1 ${['assistant','review'].includes(progress.stage || '') ? 'bg-gold-400/10 text-gold-200' : 'bg-ink-800 text-ink-400'}`}>③ วิจารณ์/ตรวจ</div>
            </div>
            <p className="mt-2 text-center text-[10px] text-ink-500">{progress.neurons !== undefined ? `ใช้ AI ${progress.neurons.toLocaleString()} / ${(progress.budget ?? STORY_BUDGET).toLocaleString()} Neurons` : 'กำลังคำนวณการใช้ AI'} · {secs} วินาที</p>
          </div>
        )}
        {error && <p role="alert" className="text-center text-xs text-red-300">{error}</p>}
        <p className="text-center text-xs text-ink-400">
          {mode === 'ai' ? '120 วินาที' : 'ความยาวตามบท'}, 1080×1920 · งบ AI ไม่เกิน {STORY_BUDGET.toLocaleString()} Neurons ต่อเรื่อง
          {mode === 'ai' && !aiReady && !busy && !asking && ' (ใส่หัวข้ออย่างน้อย 4 ตัวอักษร)'}
        </p>
      </div>
    </>
  )
}
