// ทดสอบด่านจัดองค์ประกอบเฟรม 0 Neurons: npx tsx scripts/test-layout.ts
import { engineOverlays, normalizePlan, type Plan } from '../shared/director'
import { buildComposeMessages, composeSchema, cuesOf, mergeComposition } from '../shared/brain-v3/compose'
import { boxes, checkLayout, collisions, resolveLayout } from '../shared/brain-v3/layout'

let fails = 0
const ok = (cond: unknown, name: string) => { if (!cond) { fails++; console.error('✗', name) } else console.log('✓', name) }
const req = { topic: 'ทดสอบ', genre: 'general', voice: 'male', music: 'calm', brand: '', source: 'ai' } as never
const reqUser = { ...(req as object), source: 'user' } as never

const mk = (extra: Record<string, unknown>[]) => ({
  title: 't', hook: 'h', tone: 'x', mode: 'mix', ending: 'question', caption: 'c', hashtags: [], characters: [],
  shots: extra.map((e, i) => ({ sec: 4, scene: `ฉาก${Math.floor(i / 3)}`, bg: 'village_day', items: [], view: 'mid', cam: 'drift', mood: 'calm', say: `ช็อตที่ ${i + 1}`, ...e })),
})

// ── 1) ตัวเลขที่ไม่มีในบทต้องถูกตัด และตัวเลขที่มีในบทต้องผ่าน ──
{
  const raw = mk([
    { say: 'บริษัทมีรายได้ 300 ล้านบาท', number: { to: 300, label: 'รายได้', unit: 'ล้านบาท' }, big: '300 ล้าน' },
    { say: 'แต่แล้วทุกอย่างก็พัง', number: { to: 999, label: 'แต่งเอง' }, stamp: 'พังแล้ว' },
  ])
  const { plan, warnings } = normalizePlan(raw, 1, '', true, 'ai')
  ok(plan.shots[0].number?.to === 300, 'ตัวเลขที่มีในบทผ่าน')
  ok(!plan.shots[1].number, 'ตัวเลขแต่ง (999) ถูกตัด')
  ok(warnings.some((w) => w.includes('999')), 'มีคำเตือนเรื่องตัวเลขแต่ง')
  ok(plan.shots[1].stamp === 'พังแล้ว', 'ตราประทับที่ไม่มีตัวเลขผ่านในโหมด AI')
}

// ── 2) โหมดบทผู้ใช้: ข้อความต้องเป็นคำที่อยู่ในบทพูดของช็อตนั้นเท่านั้น ──
{
  const raw = mk([{ say: 'เขาเปิดประตูออกมาเจอความจริง', big: 'ความจริง', label: 'ที่ไหนสักแห่ง' }])
  const { plan } = normalizePlan(raw, 1, '', false, 'user')
  ok(plan.shots[0].big === 'ความจริง', 'USER: big ที่คัดจากบทผ่าน')
  ok(!plan.shots[0].label, 'USER: label ที่ไม่มีในบทถูกตัด')
}

// ── 3) bars/timeline ต้องเหลืออย่างน้อย 2 รายการที่มีที่มา ──
{
  const raw = mk([
    { say: 'ร้าน A ขายได้ 120 ชิ้น ร้าน B ขายได้ 80 ชิ้น', bars: { title: 'ยอดขาย', unit: 'ชิ้น', items: [{ name: 'ร้าน A', value: 120 }, { name: 'ร้าน B', value: 80 }, { name: 'ร้าน C', value: 77 }] } },
    { say: 'ปี 2000 เปิดร้าน ปี 2010 ขยายสาขา', timeline: { points: [{ year: '2000', text: 'เปิดร้าน' }, { year: '2010', text: 'ขยายสาขา' }], now: 2 } },
  ])
  const { plan } = normalizePlan(raw, 1, '', true, 'ai')
  ok(plan.shots[0].bars?.items.length === 2, 'bars ตัดแท่งที่ตัวเลขไม่มีในบท (77) เหลือ 2')
  ok(plan.shots[1].timeline?.points.length === 2 && plan.shots[1].timeline?.now === 2, 'timeline ผ่านพร้อม now')
  const eo = engineOverlays(plan.shots[0]) as { bars: { items: unknown[][] } }
  ok(Array.isArray(eo.bars.items[0]) && eo.bars.items[0][0] === 'ร้าน A', 'engineOverlays แปลง bars เป็น tuple ของเอนจิน')
}

// ── 4) ตัวแก้การชน: แปลงชนิดก่อนลบ ──
{
  const raw = mk([
    { say: 'ยอดขาย 120 ชิ้น กับ 80 ชิ้น', bars: { items: [{ name: 'ก', value: 120 }, { name: 'ข', value: 80 }] }, big: 'ยอดขาย', label: 'ยอดขาย', view: 'close', fx: ['flash', 'tilt'] },
    { say: 'ช็อตว่าง' },
  ])
  const { plan } = normalizePlan(raw, 1, '120 80', true, 'ai')
  ok(collisions(plan.shots[0]).length >= 1, 'ตรวจพบการชน big/label กับ bars')
  const { plan: out, changes } = resolveLayout(plan)
  const s = out.shots[0]
  ok(!s.big && !s.label, 'big/label ที่ชนกับ bars ออกจากโซนบน')
  ok(s.hud?.type === 'kinetic' || s.hud?.type === 'place', 'ข้อความที่ชนถูกแปลงเป็น HUD ชั้นล่าง ไม่ได้หายไปเฉยๆ')
  ok(s.view === 'mid', 'ภาพใกล้ + แผงข้อมูล → ถอยเป็น mid')
  ok(s.cam === 'still' || s.cam === 'drift', 'แผงข้อมูลใช้กล้องนิ่ง')
  ok(!s.fx?.some((f) => f === 'flash' || f === 'tilt'), 'เอฟเฟกต์แรง/เบลอทับข้อความถูกแทนที่')
  ok(!!s.fx?.length, 'เอฟเฟกต์ถูกแทนด้วยโทนนุ่ม ไม่ได้ลบหมด')
  ok(changes.length >= 3, `มีบันทึกการแก้ ${changes.length} รายการ`)
  ok(checkLayout(out).issues.length === 0, 'หลังแก้ไม่เหลือการชน')
}

// ── 5) HUD ติดกัน: ย้ายไปช็อตว่างก่อน ไม่ได้ค่อยเบาลง ──
{
  const raw = mk([
    { say: 'ก', hudType: 'warning' },
    { say: 'ข', hudType: 'warning' },
    { say: 'ค' },
    { say: 'ง' },
  ])
  const { plan } = normalizePlan(raw, 1, '', true, 'ai')
  const { plan: out } = resolveLayout(plan)
  ok(!(out.shots[0].hud && out.shots[1].hud && out.shots[0].hud.type === out.shots[1].hud.type), 'HUD ชนิดเดียวกันไม่ติดกันแล้ว')
  ok(out.shots.filter((s) => s.hud).length >= 2, 'HUD ไม่ถูกลบทิ้ง (ย้ายหรือเปลี่ยนชนิด)')
}

// ── 6) Composer: schema/prompt/merge ──
{
  const raw = mk([{ say: 'ราคา 50 บาท', hudType: 'quest', hudText: 'ภารกิจ', fx: ['rain'] }, { say: 'ช็อตสอง' }])
  const msgs = buildComposeMessages(raw, req)
  ok(msgs[0].content.includes('y 1435') && msgs[0].content.includes('โซนข้อมูลบน'), 'prompt มีแผนที่จอจริง')
  ok(msgs[1].content.includes('ตัวเลขในบท=50'), 'cues ตรวจพบตัวเลขในบท')
  ok(JSON.stringify(composeSchema(2)).includes('"maxItems":4'), 'schema ใช้ได้')
  const merged = mergeComposition(raw, { shots: [
    { n: 1, focus: 'ดูราคา', keep: false, hudType: '', hudText: '', hudValue: 0, fx: [], number: { to: 50, label: 'ราคา', unit: 'บาท', prefix: '' } },
    { n: 2, focus: 'ดูสีหน้า', keep: true },
  ] })
  const m = merged.raw as { shots: Record<string, unknown>[] }
  ok(merged.applied === 2 && merged.overlays === 1, 'merge นับ overlay ถูก')
  ok(m.shots[0].hudType === '' && (m.shots[0].fx as unknown[]).length === 0, 'keep=false ล้าง HUD/fx เดิม')
  ok(!!m.shots[0].number && m.shots[0].compose === 'ดูราคา', 'ใส่ number + เหตุผลการจัดเฟรม')
  const { plan } = normalizePlan(merged.raw, 1, '', true, 'ai')
  ok(plan.shots[0].number?.to === 50 && plan.shots[0].compose === 'ดูราคา', 'ผ่าน normalizePlan ครบวงจร')
  ok(cuesOf('ปี 2500 เทียบกับ 2000', 'a', 'b').join().includes('มีการเทียบ'), 'cues จับการเทียบ')
}

// ── 7) ความหนาแน่น ──
{
  const raw = mk(Array.from({ length: 6 }, (_, i) => ({ say: `ข้อ ${i + 1}`, big: `ข้อ ${i + 1}` })))
  const { plan } = normalizePlan(raw, 1, '', true, 'ai')
  ok(checkLayout(plan).notes.length >= 1, 'เตือนเมื่อข้อความหนักติดกัน 3 ช็อตขึ้นไป')
  ok(boxes(plan.shots[0]).length === 1, 'boxes คืนโซนของ big')
}

if (fails) { console.error(`\n${fails} ข้อไม่ผ่าน`); process.exit(1) }
console.log('\nผ่านทั้งหมด')
void (null as unknown as Plan)
