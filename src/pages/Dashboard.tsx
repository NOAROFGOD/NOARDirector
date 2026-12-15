import { useEffect } from 'react'
import { useDraft } from '../store'
import { greeting, quotaPct } from '../lib/script'
import { daysLeft, thaiDate } from '../components/dates'
import { NOTICE_ICON, RANK, useSession, type Usage } from '../components/LoginGate'
import MyCloudClips from '../components/MyCloudClips'
import { RecentWorks } from '../components/Covers'
import Showcase from '../components/Showcase'
import { Button, Container, Group, Panel, Progress, Row, Section, TextLink } from '../components/ui'
import { useNavigate } from 'react-router-dom'

function Quota({ label, unit, u }: { label: string; unit: string; u: Usage }) {
  const full = u.limit !== null && u.used >= u.limit
  return (
    <div className="rounded-tile bg-white p-6 sm:p-8">
      <div className="text-[15px] text-ink-400">{label}</div>
      <div className="mt-3 text-[44px] font-semibold leading-none tracking-[-0.01em] text-ink-100 sm:text-[56px]">{u.used.toLocaleString()}</div>
      <div className="mb-5 mt-2 text-[14px] text-ink-400">จาก {u.limit === null ? 'ไม่จำกัด' : u.limit.toLocaleString()} {unit}</div>
      <Progress value={u.limit ? (u.used / u.limit) * 100 : 0} tone={full ? 'red' : 'gold'} />
    </div>
  )
}

const TIPS = [
  'กด Ctrl/⌘ + K เพื่อค้นหาและสั่งงานได้จากทุกหน้า',
  'กด ? เพื่อดูคีย์ลัดทั้งหมด เช่น ← → เปลี่ยนช็อตในสตูดิโอ',
  'แก้บทผิดแล้ว? กด Ctrl/⌘ + Z เพื่อเลิกทำได้เลย',
  'ในสตูดิโอมีแท็บ “เครื่องมือ” สำหรับค้นหา-แทนที่คำทั้งเรื่องและสลับกล้องอัตโนมัติ',
  'ส่งออกคำบรรยาย .srt จากแท็บเครื่องมือ ไปใช้กับแอปตัดต่อได้',
  'ปักหมุด ★ เรื่องที่ใช้บ่อยในหน้า “หนังของฉัน” ให้ขึ้นก่อนเสมอ',
  'สำรองบทเป็นไฟล์ .json ไว้ก่อนแก้ครั้งใหญ่ กู้คืนได้ทุกเมื่อ',
]

export default function Dashboard() {
  const { me, refresh } = useSession()
  const { draft } = useDraft()
  const hot = (Object.entries({ 'เรนเดอร์คลิป': me.usage.clip, 'สร้างบทด้วย AI': me.usage.ai, 'เสียงพากย์': me.usage.tts }) as [string, Usage][])
    .map(([k, u]) => ({ k, pct: quotaPct(u.used, u.limit) }))
    .filter((x): x is { k: string; pct: number } => x.pct !== null && x.pct >= 80)
  const tip = TIPS[Math.floor(Date.now() / 86400000) % TIPS.length]
  const nav = useNavigate()
  useEffect(() => { refresh() }, [refresh]) // ตัวเลขโควตาล่าสุดทุกครั้งที่เปิดหน้า

  const left = me.expires ? daysLeft(me.expires, me.today) : null
  const info: [string, string][] = [
    ['แพ็กเกจ', RANK[me.plan]],
    ['License Key', me.plan === 'admin' ? 'รหัสผู้ดูแล' : me.hint ?? 'คีย์รุ่นเก่า'],
    ['เริ่มใช้', thaiDate(me.activated)],
    ['หมดอายุ', me.expires ? thaiDate(me.expires) : 'ตลอดชีพ'],
    ['คงเหลือ', left === null ? 'ไม่จำกัด' : left === 0 ? 'หมดวันนี้' : `${left} วัน`],
  ]

  return (
    <>
      <section className="bg-white pb-6 pt-12 text-center sm:pt-20">
        <Container>
          <div className="hero-stage">
          <h1 className="text-[36px] font-semibold leading-[1.18] tracking-[-0.01em] [text-wrap:balance] sm:text-[52px] lg:text-hero">{greeting(new Date().getHours())}, {me.name}</h1>
          <p className="mt-3 text-[19px] text-ink-400 sm:text-lead">พร้อมสร้างผลงานใหม่ได้ทุกเมื่อ</p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
            <Button variant="primary" onClick={() => nav('/create')}>สร้างหนังใหม่</Button>
            <TextLink to="/movies">ดูหนังทั้งหมด</TextLink>
          </div>
          </div>
        </Container>
        {draft.shots.length > 0 && (
          <div className="mx-auto mt-8 flex max-w-page flex-col items-center justify-between gap-3 rounded-tile bg-ink-800 px-6 py-5 text-left sm:flex-row">
            <div className="min-w-0">
              <div className="text-[13px] text-ink-400">ร่างที่ค้างไว้ในเครื่องนี้</div>
              <div className="truncate text-[18px] font-semibold text-ink-100">{draft.title || 'ยังไม่มีชื่อ'} · {draft.shots.length} ช็อต</div>
            </div>
            <Button variant="primary" onClick={() => nav('/studio')}>ทำต่อในสตูดิโอ</Button>
          </div>
        )}
        <Showcase />
        <div className="mt-10 sm:mt-14"><RecentWorks /></div>
      </section>

      <Section tone="gray">
        <h2 className="mb-8 text-center text-[28px] font-semibold leading-snug tracking-[-0.005em] sm:mb-10 sm:text-h2">การใช้งานวันนี้</h2>
        {hot.length > 0 && (
          <p role="status" className="mb-5 rounded-2xl bg-[#ff9f0a]/15 px-4 py-3 text-center text-[14px] text-[#8a4b00]">
            โควตาใกล้เต็ม: {hot.map((h) => `${h.k} ${h.pct}%`).join(' · ')}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-3 sm:gap-5">
          <Quota label="เรนเดอร์คลิป" unit="คลิป" u={me.usage.clip} />
          <Quota label="สร้างบทด้วย AI" unit="ครั้ง" u={me.usage.ai} />
          <Quota label="เสียงพากย์" unit="ตัวอักษร" u={me.usage.tts} />
        </div>
        <p className="mt-6 text-center text-[14px] text-ink-400">💡 เคล็ดลับวันนี้: {tip}</p>
      </Section>

      <Section>
        <div className="grid items-start gap-5 md:grid-cols-2">
          <Panel title="บัญชีของคุณ" action={<TextLink to="/settings" className="!text-[14px]">ตั้งค่า</TextLink>}>
            <Group>
              {info.map(([k, v]) => <Row key={k} label={k}>{v}</Row>)}
            </Group>
            {left !== null && left <= 3 && <p role="status" className="mt-4 rounded-2xl bg-[#ff9f0a]/15 px-4 py-3 text-[14px] text-[#8a4b00]">คีย์ใกล้หมดอายุ ติดต่อผู้ดูแลเพื่อต่ออายุ</p>}
          </Panel>
          {me.notices.length > 0 ? (
            <Panel title="แจ้งเตือน" hint={`${me.notices.length} รายการ`}>
              <Group>
                {me.notices.map((n) => (
                  <div key={n.id} className="flex gap-3 px-5 py-4 text-[15px]">
                    <span aria-hidden className="text-[18px] leading-snug">{NOTICE_ICON[n.level]}</span>
                    <div className="min-w-0 break-words">
                      <b className="font-semibold text-ink-100">{n.title}</b>
                      <p className="whitespace-pre-line text-ink-300">{n.text}</p>
                      <small className="text-[12px] text-ink-400">{thaiDate(n.t)}</small>
                    </div>
                  </div>
                ))}
              </Group>
            </Panel>
          ) : <MyCloudClips />}
        </div>
        {me.notices.length > 0 && <div className="mt-5"><MyCloudClips /></div>}
      </Section>
    </>
  )
}
