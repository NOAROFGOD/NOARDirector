import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Check, FileText, MessageCircleQuestion, Sparkles, Wand2 } from 'lucide-react'
import { Button, Chip, Field, PageHeader, Panel, Progress, Segmented, cn } from '../components/ui'
import { askQuestions, generate, toDraft, type GenerateProgress } from '../api'
import { genres } from '../data/mock'
import { useDraft } from '../store'
import {
  SCRIPT_MAX, SCRIPT_MIN, answersToBrief, readSeconds, splitScript,
  type DirectorQuestion, type DirectorRequest,
} from '../../shared/director'
import { BOOST_STORY_BUDGET, STORY_BUDGET } from '../../shared/budget'
import BoostToggle from '../components/BoostToggle'
import { useSession } from '../components/LoginGate'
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
  const { me } = useSession()
  const cap = me.boost ? BOOST_STORY_BUDGET : STORY_BUDGET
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


  const stageNo = progress.stage === 'visual' ? 1 : progress.stage === 'assistant' || progress.stage === 'review' ? 2 : 0
  const stages = ['คิดเรื่อง', 'กำกับภาพ', 'วิจารณ์และตรวจ']
  const groupedStyles = Object.entries(LEMO_STYLES.reduce<Record<string, typeof LEMO_STYLES>>((acc, item) => { (acc[item.category] ||= []).push(item); return acc }, {}))

  return (
    <>
      <PageHeader eyebrow="ขั้นที่ 1 · สร้าง" icon={Wand2} title="สร้างหนังใหม่" subtitle="เลือกโหมด ใส่ไอเดีย แล้วให้ AI จัดการต่อ" />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px]">
        {/* ฝั่งซ้าย: พื้นที่เขียน */}
        <div className="min-w-0 space-y-5">
          {busy ? (
            <Panel bodyClassName="p-6 sm:p-10">
              <div role="status" aria-live="polite" className="mx-auto max-w-xl text-center">
                <span className="mx-auto grid h-14 w-14 animate-pulse place-items-center rounded-2xl bg-gold-400/10 text-gold-500"><Sparkles size={26} /></span>
                <div className="mt-4 flex items-center justify-center gap-2 text-xs font-semibold tracking-wider text-gold-500">
                  NOAR AI DIRECTOR
                  <span className="rounded-full border border-gold-400/20 bg-gold-400/10 px-2 py-0.5 text-[10px]">{modelLabel}</span>
                </div>
                <p className="mt-3 text-lg font-semibold leading-snug text-ink-100">{label}</p>
                <div className="mt-6"><Progress value={pct} /></div>
                <div className="mt-2 flex justify-between text-xs tabular-nums text-ink-400">
                  <span>{secs} วินาที</span><span>{Math.round(pct)}%</span>
                </div>
                <ol className="mt-6 grid grid-cols-3 gap-2">
                  {stages.map((t, i) => (
                    <li key={t} className={cn('rounded-xl border px-2 py-3 text-xs',
                      i < stageNo ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : i === stageNo ? 'border-gold-400/40 bg-gold-400/10 font-semibold text-gold-500'
                        : 'border-ink-700 bg-ink-850 text-ink-400')}>
                      <span className="mx-auto mb-1.5 grid h-6 w-6 place-items-center rounded-full bg-white text-[11px] font-semibold shadow-sm">
                        {i < stageNo ? <Check size={13} strokeWidth={3} /> : i + 1}
                      </span>
                      {t}
                    </li>
                  ))}
                </ol>
                <p className="mt-5 text-[11px] text-ink-500">{progress.neurons !== undefined ? `ใช้ AI ${progress.neurons.toLocaleString()} / ${(progress.budget ?? cap).toLocaleString()} Neurons` : 'กำลังคำนวณการใช้ AI'} · อย่าปิดหน้านี้จนกว่าจะเสร็จ</p>
              </div>
            </Panel>
          ) : (
            <>
              {/* เลือกโหมด */}
              <div role="tablist" aria-label="โหมดสร้างหนัง" className="grid gap-3 sm:grid-cols-2">
                {([
                  { v: 'ai', icon: Sparkles, t: 'AI CREATOR', d: 'Gemma 4 เขียนบทและเนื้อเรื่อง GLM ช่วยกำกับ' },
                  { v: 'user', icon: FileText, t: 'USER SCRIPT', d: 'ใส่บทเอง AI จัดฉาก ภาพ เสียง ไม่แตะบท' },
                ] as const).map((m) => (
                  <button
                    key={m.v}
                    role="tab"
                    aria-selected={mode === m.v}
                    onClick={() => { setMode(m.v); setError('') }}
                    className={cn(
                      'flex items-start gap-3 rounded-2xl border bg-white p-4 text-left shadow-card transition',
                      mode === m.v ? 'border-gold-400 ring-4 ring-gold-400/15' : 'border-ink-700 hover:border-ink-500',
                    )}
                  >
                    <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl', mode === m.v ? 'bg-gold-500 text-white' : 'bg-ink-800 text-ink-400')}><m.icon size={18} /></span>
                    <span className="min-w-0">
                      <span className={cn('block text-sm font-semibold', mode === m.v ? 'text-gold-500' : 'text-ink-100')}>{m.t}</span>
                      <span className="mt-0.5 block text-xs leading-snug text-ink-400">{m.d}</span>
                    </span>
                  </button>
                ))}
              </div>

              {/* 1 ไอเดีย / บท */}
              <Panel step={1} title={mode === 'ai' ? 'ไอเดียของเรื่อง' : 'บทของคุณ'} hint={mode === 'ai' ? 'บอกว่าอยากเล่าเรื่องอะไร สั้นๆ ก็พอ' : 'วางบทที่เขียนไว้ AI จะไม่แก้เนื้อเรื่องหรือบทพูด'}>
                {mode === 'ai' ? (
                  <Field label="หัวข้อ / ไอเดียหลัก">
                    <textarea className="field resize-y text-base" rows={3} maxLength={300} placeholder="เช่น ถ้าโลกหยุดหมุน 1 วินาที จะเกิดอะไรขึ้น" value={topic}
                      onChange={(e) => { setTopic(e.target.value); setQuestions(null) }} />
                    <div className="mt-1 text-right text-[11px] tabular-nums text-ink-400">{topic.length}/300</div>
                  </Field>
                ) : (
                  <div className="space-y-4">
                    <Field label="ชื่อเรื่อง (ไม่บังคับ ถ้าว่าง AI ตั้งให้จากบท)">
                      <input className="field" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />
                    </Field>
                    <Field label={`บทของคุณ (${script.length.toLocaleString()}/${SCRIPT_MAX.toLocaleString()} ตัวอักษร)`}>
                      <textarea
                        className="field min-h-[280px] resize-y font-[inherit] leading-relaxed"
                        maxLength={SCRIPT_MAX}
                        placeholder={SCRIPT_EXAMPLE}
                        value={script}
                        onChange={(e) => setScript(e.target.value)}
                      />
                    </Field>
                    <p className="rounded-lg bg-ink-850 p-3 text-xs leading-relaxed text-ink-400">
                      เขียน <b className="text-ink-200">ชื่อ: บทพูด</b> สำหรับตัวละคร, บรรทัดธรรมดา = ผู้บรรยาย, <b className="text-ink-200">(วงเล็บ)</b> = คำกำกับ (ไม่ถูกพากย์),{' '}
                      <b className="text-ink-200"># ฉาก…</b> หรือ <b className="text-ink-200">ฉากที่ 1</b> = หัวฉาก — AI ห้ามแก้เนื้อเรื่องหรือบทพูด ระบบตรวจทุกตัวอักษรก่อนบันทึก
                    </p>
                    {parsed && (parsed.error ? (
                      <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{parsed.error}</div>
                    ) : (
                      <dl className="grid grid-cols-3 divide-x divide-ink-700 overflow-hidden rounded-xl border border-ink-700 text-center">
                        <div className="p-3"><dd className="font-display text-xl font-bold text-ink-100">{parsed.segs.length}</dd><dt className="text-[11px] text-ink-400">ช็อต</dt></div>
                        <div className="p-3"><dd className="font-display text-xl font-bold text-ink-100">~{parsed.sec}</dd><dt className="text-[11px] text-ink-400">วินาที</dt></div>
                        <div className="min-w-0 p-3"><dd className="truncate text-sm font-semibold text-iris-300">{parsed.names.length ? parsed.names.join(', ') : 'ผู้บรรยาย'}</dd><dt className="text-[11px] text-ink-400">{parsed.names.length ? 'ตัวละคร' : 'คนเดียว'}</dt></div>
                      </dl>
                    ))}
                  </div>
                )}
              </Panel>

              {/* 2 แนวเรื่อง + สไตล์ภาพ */}
              <Panel step={2} title="แนวเรื่องและสไตล์ภาพ" hint="กำหนดโทนของเรื่องและภาษาภาพทั้งเรื่อง">
                <div className="space-y-5">
                  <div>
                    <span className="label">แนวเรื่อง</span>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
                      {genres.map((g) => (
                        <button key={g.id} type="button" aria-pressed={genre === g.id} onClick={() => setGenre(g.id)}
                          className={cn('flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition',
                            genre === g.id ? 'border-gold-400 bg-gold-400/5 ring-4 ring-gold-400/15' : 'border-ink-700 bg-white hover:border-ink-500')}>
                          <span className="text-2xl leading-none">{g.emoji}</span>
                          <span className={cn('text-sm font-semibold', genre === g.id ? 'text-gold-500' : 'text-ink-100')}>{g.name}</span>
                          <span className="line-clamp-2 text-[11px] leading-snug text-ink-400">{g.desc}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl border border-ink-700 bg-ink-850 p-4">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <label htmlFor="style-select" className="text-sm font-semibold text-ink-100">✦ สไตล์ภาพ</label>
                      <span className="rounded-full border border-gold-400/20 bg-gold-400/10 px-2 py-0.5 text-[10px] font-semibold text-gold-500">{LEMO_STYLES.length} STYLES</span>
                    </div>
                    <select id="style-select" className="field" value={styleId} onChange={(e) => setStyleId(e.target.value)}>
                      <option value="auto">✨ อัตโนมัติ — ให้ AI เลือกสไตล์ที่เหมาะกับเรื่อง</option>
                      {groupedStyles.map(([category, items]) => (
                        <optgroup key={category} label={category}>
                          {items.map((item) => <option key={item.id} value={item.id}>{item.th} · {item.en}</option>)}
                        </optgroup>
                      ))}
                    </select>
                    {selectedStyle ? (
                      <div className="mt-3 rounded-lg border border-ink-700 bg-white px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-2"><span className="text-sm font-semibold text-ink-100">{selectedStyle.th}</span><span className="text-xs text-ink-500">{selectedStyle.en}</span><span className="ml-auto rounded-full bg-iris-400/10 px-2 py-0.5 text-[10px] text-iris-300">{selectedStyle.category}</span></div>
                        <p className="mt-1 text-xs leading-relaxed text-ink-300">เหมาะกับ: {selectedStyle.uses.join(' · ')}</p>
                      </div>
                    ) : <p className="mt-2 text-xs text-ink-400">ระบบจะวิเคราะห์แนวเรื่องและเลือกภาษาภาพที่เหมาะสมให้โดยอัตโนมัติ</p>}
                  </div>
                </div>
              </Panel>

              {/* 3 รายละเอียดเพิ่มเติม (AI เท่านั้น) */}
              {mode === 'ai' && (
                <Panel step={3} title="รายละเอียดเพิ่มเติม" hint="ไม่บังคับ">
                  <div className="space-y-4">
                    <Field label="ข้อเท็จจริง / ชื่อ / สิ่งที่ห้ามมี">
                      <textarea className="field resize-y" rows={2} maxLength={300} placeholder="ใส่เฉพาะข้อมูลที่ต้องการให้ใช้หรือห้ามใช้" value={extra} onChange={(e) => setExtra(e.target.value)} />
                    </Field>

                    {questions && (
                      <div className="space-y-4 rounded-xl border border-gold-400/30 bg-gold-400/5 p-4">
                        <p className="flex items-center gap-1.5 text-sm font-semibold text-ink-100"><MessageCircleQuestion size={16} className="text-gold-500" /> ผู้กำกับอยากรู้เพิ่ม <span className="text-xs font-normal text-ink-400">(ตอบเฉพาะข้อที่อยากกำหนด)</span></p>
                        {questions.map((q, i) => (
                          <div key={q.q} className="space-y-2">
                            <p className="text-sm text-ink-200">{i + 1}. {q.q}</p>
                            <div className="flex flex-wrap gap-1.5">
                              {q.options.map((o) => (
                                <Chip key={o} active={answers[i] === o} onClick={() => setAnswers((a) => a.map((x, j) => (j === i ? (x === o ? '' : o) : x)))}>{o}</Chip>
                              ))}
                            </div>
                            <input className="field text-sm" maxLength={120} placeholder="หรือพิมพ์คำตอบเอง" value={q.options.includes(answers[i]) ? '' : answers[i] ?? ''}
                              onChange={(e) => setAnswers((a) => a.map((x, j) => (j === i ? e.target.value : x)))} />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </Panel>
              )}
            </>
          )}
        </div>

        {/* ฝั่งขวา: สรุปและปุ่มสร้าง */}
        <aside className="space-y-4 lg:sticky lg:top-20">
          <Panel title="เสียงและสร้าง" hint="ตรวจสรุปก่อนกดสร้าง">
            <div className="space-y-4">
              <Field label="เสียงบรรยาย">
                <Segmented value={voice} onChange={setVoice} options={[{ value: 'male', label: 'ชาย' }, { value: 'female', label: 'หญิง' }]} />
              </Field>
              <Field label="ดนตรี">
                <select className="field" value={music} disabled={busy} onChange={(e) => setMusic(e.target.value)}>
                  {musics.map((m) => <option key={m.v} value={m.v}>{m.l}</option>)}
                </select>
              </Field>

              <dl className="space-y-2 rounded-xl bg-ink-850 p-3 text-sm">
                {[['โหมด', mode === 'ai' ? 'AI CREATOR' : 'USER SCRIPT'], ['แนวเรื่อง', genres.find((g) => g.id === genre)?.name ?? '-'], ['สไตล์ภาพ', selectedStyle?.th ?? 'อัตโนมัติ'], ['ความยาว', mode === 'ai' ? '120 วินาที' : 'ตามบท'], ['เพดานงบ AI', `${cap.toLocaleString()} Neurons`]].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3"><dt className="text-ink-400">{k}</dt><dd className="min-w-0 truncate text-right font-medium text-ink-100">{v}</dd></div>
                ))}
              </dl>

              {mode === 'ai' ? (
                questions ? (
                  <div className="grid grid-cols-[auto_1fr] gap-2">
                    <Button icon={ArrowLeft} disabled={busy} onClick={() => setQuestions(null)}>แก้หัวข้อ</Button>
                    <Button variant="primary" icon={Wand2} disabled={!aiReady} onClick={submitAi}>{busy ? 'AI กำลังเขียนบท…' : 'ให้ AI สร้างบท'}</Button>
                  </div>
                ) : (
                  <div className="grid grid-cols-[1fr_auto] gap-2">
                    <Button variant="primary" icon={MessageCircleQuestion} disabled={!aiReady} onClick={ask}>{asking ? 'ผู้กำกับกำลังคิดคำถาม…' : 'ถัดไป: ให้ AI ถามรายละเอียด'}</Button>
                    <Button icon={Wand2} disabled={!aiReady} onClick={submitAi} title="ข้ามคำถาม สร้างบททันที">ข้าม</Button>
                  </div>
                )
              ) : (
                <Button variant="primary" icon={Wand2} className="w-full" disabled={!userReady} onClick={submitUser}>
                  {busy ? 'AI กำลังจัดฉาก…' : 'ให้ AI จัดฉาก ตัวละคร กล้อง อารมณ์'}
                </Button>
              )}

              {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-center text-xs text-red-700">{error}</p>}
              {mode === 'ai' && !aiReady && !busy && !asking && <p className="text-center text-xs text-ink-400">ใส่หัวข้ออย่างน้อย 4 ตัวอักษร</p>}
              {mode === 'user' && !parsed && !busy && <p className="text-center text-xs text-ink-400">วางบทอย่างน้อย {SCRIPT_MIN.toLocaleString()} ตัวอักษรเพื่อให้ระบบแบ่งช็อต</p>}
            </div>
          </Panel>
          <BoostToggle />
        </aside>
      </div>
    </>
  )
}
