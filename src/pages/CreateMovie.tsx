import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, FileText, MessageCircleQuestion, Sparkles, Wand2 } from 'lucide-react'
import { Button, Chip, Segmented, cn } from '../components/ui'
import { askQuestions, generate, toDraft, type GenerateProgress } from '../api'
import { genres } from '../data/mock'
import { useDraft } from '../store'
import {
  SCRIPT_MAX, SCRIPT_MIN, answersToBrief, readSeconds, splitScript,
  type DirectorQuestion, type DirectorRequest,
} from '../../shared/director'
import AiWaiting from '../components/AiWaiting'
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
    try {
      const r = await generate(req, (p) => setProgress((o) => ({ ...o, ...p })))
      setDraft(toDraft(r.id, r.production))
      if (r.warnings.length) console.warn(r.warnings)
      nav('/studio')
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

  const card = 'rounded-3xl border border-ink-700 bg-white'
  const pick = 'min-w-0 max-w-[65%] truncate rounded-lg bg-transparent py-1 text-right text-base text-ink-100 outline-none focus-visible:ring-2 focus-visible:ring-gold-400 sm:text-sm'
  const row = 'flex items-center justify-between gap-3 px-5 py-3 text-sm text-ink-400'
  const go = 'w-full !rounded-2xl !py-3.5 !text-base'

  return (
    <div className="mx-auto max-w-xl space-y-4">
      {busy && <AiWaiting label={label} model={modelLabel} pct={pct} stages={stages} stage={stageNo} />}
      {asking && <AiWaiting label="ผู้กำกับกำลังคิดคำถามเกี่ยวกับเรื่องของคุณ" />}

      <header className="pb-2 text-center">
        <h1 className="font-display text-3xl font-bold tracking-tight text-ink-100">วันนี้อยากเล่าเรื่องอะไร</h1>
        <div role="tablist" aria-label="โหมดสร้างหนัง" className="mt-5 inline-grid grid-cols-2 rounded-full bg-ink-800 p-1">
          {([['ai', Sparkles, 'ให้ AI เขียน'], ['user', FileText, 'ใช้บทของฉัน']] as const).map(([v, Icon, t]) => (
            <button key={v} type="button" role="tab" aria-selected={mode === v} onClick={() => { setMode(v); setError('') }}
              className={cn('flex items-center justify-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition', mode === v ? 'bg-white text-gold-500 shadow-sm' : 'text-ink-400')}>
              <Icon size={15} />{t}
            </button>
          ))}
        </div>
      </header>

      <section className={cn(card, 'p-5 focus-within:border-gold-400 focus-within:ring-4 focus-within:ring-gold-400/15')}>
        {mode === 'ai' ? (
          <>
            <textarea aria-label="ไอเดียของเรื่อง" rows={4} maxLength={300} value={topic} placeholder="เช่น ถ้าโลกหยุดหมุน 1 วินาที จะเกิดอะไรขึ้น"
              className="w-full resize-none bg-transparent text-lg leading-relaxed text-ink-100 outline-none placeholder:text-ink-500"
              onChange={(e) => { setTopic(e.target.value); setQuestions(null) }} />
            <div className="text-right text-xs tabular-nums text-ink-500">{topic.length}/300</div>
          </>
        ) : (
          <>
            <input aria-label="ชื่อเรื่อง" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="ชื่อเรื่อง (ไม่บังคับ)"
              className="w-full border-b border-ink-700 bg-transparent pb-3 text-base font-semibold text-ink-100 outline-none placeholder:text-ink-500" />
            <textarea aria-label="บทของคุณ" rows={9} maxLength={SCRIPT_MAX} value={script} placeholder={SCRIPT_EXAMPLE} onChange={(e) => setScript(e.target.value)}
              className="mt-3 w-full resize-y bg-transparent text-base leading-relaxed text-ink-100 outline-none placeholder:text-ink-500" />
            <div className="flex justify-between gap-3 text-xs text-ink-500">
              <span>{parsed && !parsed.error ? `${parsed.segs.length} ช็อต ประมาณ ${parsed.sec} วินาที` : 'ชื่อ: บทพูด สำหรับตัวละคร AI ไม่แก้บทของคุณ'}</span>
              <span className="tabular-nums">{script.length.toLocaleString()}/{SCRIPT_MAX.toLocaleString()}</span>
            </div>
            {parsed?.error && <p role="alert" className="mt-2 text-xs text-red-700">{parsed.error}</p>}
          </>
        )}
      </section>

      <div role="group" aria-label="แนวเรื่อง" className="flex flex-wrap justify-center gap-2">
        {genres.map((g) => (
          <Chip key={g.id} active={genre === g.id} onClick={() => setGenre(g.id)}>{g.emoji} {g.name}</Chip>
        ))}
      </div>

      <section className={cn(card, 'divide-y divide-ink-700')}>
        <label className={row}>สไตล์ภาพ
          <select className={pick} value={styleId} onChange={(e) => setStyleId(e.target.value)}>
            <option value="auto">อัตโนมัติ</option>
            {groupedStyles.map(([category, items]) => (
              <optgroup key={category} label={category}>
                {items.map((s) => <option key={s.id} value={s.id}>{s.th}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <div className={row}>เสียงบรรยาย
          <Segmented value={voice} onChange={setVoice} options={[{ value: 'male', label: 'ชาย' }, { value: 'female', label: 'หญิง' }]} />
        </div>
        <label className={row}>ดนตรี
          <select className={pick} value={music} onChange={(e) => setMusic(e.target.value)}>
            {musics.map((m) => <option key={m.v} value={m.v}>{m.l}</option>)}
          </select>
        </label>
        {mode === 'ai' && (
          <details className="px-5 py-3.5 text-sm text-ink-400">
            <summary className="cursor-pointer">ข้อมูลเพิ่มเติม หรือสิ่งที่ห้ามมี</summary>
            <textarea className="field mt-3" rows={3} maxLength={300} value={extra} onChange={(e) => setExtra(e.target.value)} />
          </details>
        )}
      </section>

      {mode === 'ai' && questions && (
        <section className={cn(card, 'space-y-5 p-5')}>
          <h2 className="font-semibold text-ink-100">ผู้กำกับอยากรู้เพิ่ม (ตอบเฉพาะข้อที่อยากกำหนด)</h2>
          {questions.map((q, i) => (
            <div key={q.q} className="space-y-2">
              <p className="text-sm text-ink-200">{q.q}</p>
              <div className="flex flex-wrap gap-1.5">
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

      {error && <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-center text-sm text-red-700">{error}</p>}

      {mode === 'user' ? (
        <Button variant="primary" icon={Wand2} className={go} disabled={!userReady} onClick={submitUser}>สร้างหนังจากบทนี้</Button>
      ) : questions ? (
        <div className="space-y-2">
          <Button variant="primary" icon={Wand2} className={go} disabled={!aiReady} onClick={submitAi}>สร้างบท</Button>
          <Button variant="ghost" icon={ArrowLeft} className="w-full" onClick={() => setQuestions(null)}>แก้หัวข้อ</Button>
        </div>
      ) : (
        <div className="space-y-2">
          <Button variant="primary" icon={Wand2} className={go} disabled={!aiReady} onClick={submitAi}>สร้างหนัง</Button>
          <Button variant="ghost" icon={MessageCircleQuestion} className="w-full" disabled={!aiReady} onClick={ask}>ให้ AI ถามรายละเอียดก่อน</Button>
        </div>
      )}
    </div>
  )
}
