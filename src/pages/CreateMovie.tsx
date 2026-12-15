import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Dices, FileText, MessageCircleQuestion, Sparkles, Wand2 } from 'lucide-react'
import { Button, Chip, Container, Segmented, cn } from '../components/ui'
import { askQuestions, generate, toDraft, type GenerateProgress } from '../api'
import { genres } from '../data/mock'
import { useDraft } from '../store'
import {
  SCRIPT_MAX, SCRIPT_MIN, answersToBrief, readSeconds, splitScript,
  type DirectorQuestion, type DirectorRequest,
} from '../../shared/director'
import AiWaiting from '../components/AiWaiting'
import { pickIdea } from '../lib/script'
import { readJson, writeJson } from '../lib/prefs'
import type { Genre } from '../types'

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
  // จำข้อความที่พิมพ์ค้างไว้ ปิดหน้าแล้วกลับมาไม่หาย (ล้างเมื่อสร้างสำเร็จ)
  const saved = useMemo(() => readJson<Record<string, unknown>>('noar.createForm', {}), [])
  const sv = (k: string) => (typeof saved[k] === 'string' ? (saved[k] as string) : '')
  const [topic, setTopic] = useState(() => sv('topic'))
  const [extra, setExtra] = useState(() => sv('extra'))
  const [title, setTitle] = useState(() => sv('title'))
  const [script, setScript] = useState(() => sv('script'))
  const [voice, setVoice] = useState<'male' | 'female'>(draft.voice)
  const [music, setMusic] = useState(draft.music)

  // ขั้น AI ถามรายละเอียดบท (โหมด AI CREATOR)
  const [questions, setQuestions] = useState<DirectorQuestion[] | null>(null)
  const [answers, setAnswers] = useState<string[]>([])
  const [asking, setAsking] = useState(false)

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [progress, setProgress] = useState<GenerateProgress>({})
  useEffect(() => { try { localStorage.setItem('noar.createMode', mode) } catch { /* ไม่จำ */ } }, [mode])
  useEffect(() => {
    const t = setTimeout(() => writeJson('noar.createForm', { topic, extra, title, script }), 400)
    return () => clearTimeout(t)
  }, [topic, extra, title, script])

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

  const base = { genre, voice, music, brand: draft.brand }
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
    try {
      const r = await generate(req, (p) => setProgress((o) => ({ ...o, ...p })))
      setDraft(toDraft(r.id, r.production))
      writeJson('noar.createForm', {})
      nav('/studio', { state: { warnings: r.warnings } })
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
  const pct = progress.stage === 'review' ? 97 : progress.stage === 'assistant' ? 94 : progress.stage === 'compose' ? 91 : progress.stage === 'visual' ? Math.min(90, 55 + (visuals / total) * 35) : progress.stage === 'creator' ? Math.min(50, shots ? 10 + (shots / total) * 40 : 12) : shots ? Math.min(50, 10 + (shots / total) * 40) : 5
  const label = progress.detail || (progress.stage === 'visual'
    ? `ผู้กำกับภาพกำลังจัดฉากและมุมกล้อง ${visuals} จาก ${total} ช็อต`
    : progress.stage === 'assistant'
    ? (progress.model?.includes('muse') ? 'Muse Ember กำลังตรวจงานภาพ' : 'DeepSeek กำลังสร้างและซ่อม SVG')
    : progress.stage === 'review'
      ? 'NOAR Quality Gate กำลังตรวจความพร้อม'
      : !shots
        ? (mode === 'user' ? 'กำลังอ่านบทของคุณ' : 'GPT-OSS-20B กำลังคิดบท')
        : shots < total
          ? (mode === 'user' ? `จัดภาพแล้ว ${shots} จาก ${total} ช็อต` : `เขียนแล้ว ${shots} จากประมาณ ${total} ช็อต`)
          : 'กำลังตรวจและบันทึก')
  const modelLabel = progress.model?.includes('deepseek') ? 'DEEPSEEK 1214' : progress.model?.includes('gpt-oss') ? 'GPT-OSS-20B' : progress.model?.includes('muse') ? 'MUSE EMBER 1.1' : progress.model || 'NOAR AI'


  const stageNo = progress.stage === 'visual' || progress.stage === 'compose' ? 1 : progress.stage === 'assistant' || progress.stage === 'review' ? 2 : 0
  const stages = ['คิดเรื่อง', 'ทำภาพ', 'ตรวจด้วยโค้ด']

  const pick = 'min-w-0 max-w-[65%] cursor-pointer truncate rounded-lg bg-transparent py-1 text-right text-base text-ink-400 outline-none sm:text-[15px]'
  const row = 'flex min-h-[54px] items-center justify-between gap-3 px-5 py-2 text-[15px] text-ink-100'
  const go = 'w-full !py-3.5 !text-[17px]'

  return (
    <Container className="!max-w-[680px] pb-20">
      {busy && <AiWaiting label={label} model={modelLabel} pct={pct} stages={stages} stage={stageNo} />}
      {asking && <AiWaiting label="GPT-OSS-20B กำลังตรวจโจทย์และถามเฉพาะข้อมูลที่จำเป็น" model="GPT-OSS-20B" />}

      <header className="pb-8 pt-10 text-center sm:pb-10 sm:pt-16">
        <h1 className="text-[34px] font-semibold leading-[1.18] tracking-[-0.01em] [text-wrap:balance] sm:text-[48px]">วันนี้อยากเล่าเรื่องอะไร</h1>
        <p className="mt-3 text-[19px] text-ink-400">เริ่มจากไอเดียสั้นๆ หรือวางบทของคุณเอง</p>
        <div role="tablist" aria-label="โหมดสร้างหนัง" className="mt-7 inline-grid grid-cols-2 rounded-full bg-ink-700/70 p-1">
          {([['ai', Sparkles, 'ให้ AI เขียน'], ['user', FileText, 'ใช้บทของฉัน']] as const).map(([v, Icon, t]) => (
            <button key={v} type="button" role="tab" aria-selected={mode === v} onClick={() => { setMode(v); setError('') }}
              className={cn('flex items-center justify-center gap-2 rounded-full px-5 py-2 text-[14px] transition', mode === v ? 'bg-white font-medium text-ink-100 shadow-[0_1px_3px_rgba(0,0,0,.14)]' : 'text-ink-400 hover:text-ink-100')}>
              <Icon size={15} />{t}
            </button>
          ))}
        </div>
      </header>

      <div className="space-y-4">
        <section className="rounded-card bg-ink-800 p-6 ring-0 transition focus-within:bg-white focus-within:shadow-glow focus-within:ring-1 focus-within:ring-gold-500 sm:p-8">
          {mode === 'ai' ? (
            <>
              <textarea aria-label="ไอเดียของเรื่อง" rows={4} maxLength={300} value={topic} placeholder="เช่น ถ้าโลกหยุดหมุน 1 วินาที จะเกิดอะไรขึ้น"
                className="w-full resize-none bg-transparent text-[21px] leading-[1.5] text-ink-100 outline-none placeholder:text-ink-500 sm:text-[24px]"
                onChange={(e) => { setTopic(e.target.value); setQuestions(null) }} />
              <div className="flex items-center justify-between text-[12px] text-ink-500">
                <button type="button" onClick={() => { setTopic(pickIdea(topic)); setQuestions(null) }} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[13px] text-ink-300 transition hover:text-ink-100"><Dices size={14} />สุ่มไอเดีย</button>
                <span className="tabular-nums">{topic.length}/300</span>
              </div>
            </>
          ) : (
            <>
              <input aria-label="ชื่อเรื่อง" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="ชื่อเรื่อง (ไม่บังคับ)"
                className="w-full border-b border-ink-600 bg-transparent pb-3 text-[19px] font-semibold text-ink-100 outline-none placeholder:font-normal placeholder:text-ink-500" />
              <textarea aria-label="บทของคุณ" rows={9} maxLength={SCRIPT_MAX} value={script} placeholder={SCRIPT_EXAMPLE} onChange={(e) => setScript(e.target.value)}
                className="mt-4 w-full resize-y bg-transparent text-[17px] leading-relaxed text-ink-100 outline-none placeholder:text-ink-500" />
              {!script && <button type="button" onClick={() => setScript(SCRIPT_EXAMPLE)} className="mt-1 text-[13px] text-gold-300 hover:underline">ใส่บทตัวอย่างให้ดูรูปแบบ</button>}
              <div className="flex justify-between gap-3 text-[12px] text-ink-400">
                <span>{parsed && !parsed.error ? `${parsed.segs.length} ช็อต ประมาณ ${parsed.sec} วินาที` : 'ชื่อ: บทพูด สำหรับตัวละคร AI ไม่แก้บทของคุณ'}</span>
                <span className="tabular-nums">{script.length.toLocaleString()}/{SCRIPT_MAX.toLocaleString()}</span>
              </div>
              {parsed?.error && <p role="alert" className="mt-2 text-[13px] text-[#d70015]">{parsed.error}</p>}
            </>
          )}
        </section>

        <div role="group" aria-label="แนวเรื่อง" className="flex flex-wrap justify-center gap-2 py-3">
          {genres.map((g) => (
            <Chip key={g.id} active={genre === g.id} onClick={() => setGenre(g.id)}>{g.emoji} {g.name}</Chip>
          ))}
        </div>

        <section className="divide-y divide-ink-700 overflow-hidden rounded-[18px] bg-ink-800">
          <div className={row}>เสียงบรรยาย
            <Segmented value={voice} onChange={setVoice} options={[{ value: 'male', label: 'ชาย' }, { value: 'female', label: 'หญิง' }]} />
          </div>
          <label className={row}>ดนตรี
            <select className={pick} value={music} onChange={(e) => setMusic(e.target.value)}>
              {musics.map((m) => <option key={m.v} value={m.v}>{m.l}</option>)}
            </select>
          </label>
          {mode === 'ai' && (
            <details className="px-5 py-3.5 text-[15px] text-ink-100">
              <summary className="cursor-pointer select-none">ข้อมูลเพิ่มเติม หรือสิ่งที่ห้ามมี</summary>
              <textarea className="field mt-3" rows={3} maxLength={300} value={extra} onChange={(e) => setExtra(e.target.value)} />
            </details>
          )}
        </section>

        {mode === 'ai' && questions && (
          <section className="space-y-6 rounded-card bg-ink-800 p-6 sm:p-8">
            <h2 className="text-[21px] font-semibold leading-snug">ผู้กำกับอยากรู้ {questions.length} ข้อ <span className="font-normal text-ink-400">ตอบเฉพาะข้อที่อยากกำหนด ข้อที่ข้ามให้ผู้กำกับตัดสินใจเอง</span></h2>
            {questions.map((q, i) => (
              <div key={q.q} className="space-y-3">
                <p className="text-[15px] text-ink-100">{q.q}</p>
                <div className="flex flex-wrap gap-2">
                  {q.options.map((o) => (
                    <Chip key={o} active={answers[i] === o} onClick={() => setAnswers((a) => a.map((x, j) => (j === i ? (x === o ? '' : o) : x)))}>{o}</Chip>
                  ))}
                </div>
                <input className="field" maxLength={120} placeholder="หรือพิมพ์คำตอบเอง" value={q.options.includes(answers[i]) ? '' : answers[i] ?? ''}
                  onChange={(e) => setAnswers((a) => a.map((x, j) => (j === i ? e.target.value : x)))} />
              </div>
            ))}
          </section>
        )}

        {error && <p role="alert" className="rounded-2xl bg-[#ff3b30]/10 px-4 py-3 text-center text-[14px] text-[#d70015]">{error}</p>}

        <div className="pt-4">
          {mode === 'user' ? (
            <Button variant="primary" icon={Wand2} className={go} disabled={!userReady} onClick={submitUser}>สร้างหนังจากบทนี้</Button>
          ) : questions ? (
            <div className="space-y-2">
              <Button variant="primary" icon={Wand2} className={go} disabled={!aiReady} onClick={submitAi}>สร้างบท</Button>
              <Button variant="ghost" icon={ArrowLeft} className="w-full" onClick={() => setQuestions(null)}>แก้หัวข้อ</Button>
            </div>
          ) : (
            <div className="space-y-2">
              <Button variant="primary" icon={MessageCircleQuestion} className={go} disabled={!aiReady} onClick={ask}>ให้ผู้กำกับถามก่อนสร้างบท</Button>
              <Button variant="ghost" icon={Wand2} className="w-full" disabled={!aiReady} onClick={submitAi}>ข้ามคำถาม สร้างเลย</Button>
            </div>
          )}
        </div>
      </div>
    </Container>
  )
}
