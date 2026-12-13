// ขั้น "จัดองค์ประกอบเฟรม" (Frame Composer): ตัดสินชั้นบนจอของทั้งเรื่องในคำสั่งเดียว
// ต่างจากขั้นจัดภาพที่เลือก bg/กล้อง/ท่าทาง เพราะขั้นนั้นต้องคิดหลายสิบเรื่องพร้อมกัน แล้ว HUD/เอฟเฟกต์ถูกเลือกด้วยโควตา
// ขั้นนี้เห็นทั้งเรื่องเป็นจังหวะ + รู้แผนที่จอจริง เลือกเฉพาะช็อตที่ชั้นข้อมูลช่วยเล่าเรื่อง ที่เหลือปล่อยให้ภาพเล่าเอง
import { FX_HINT, HUD_HINT, HUDS, OVERLAY_KEYS, SHOT_FX, type DirectorRequest } from '../director'
import { LAYOUT_GUIDE } from './layout'

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v)
const str = { type: 'string' }
const en = (a: readonly string[]) => ({ type: 'string', enum: [...a] })
const toArabic = (s: string) => s.replace(/[๐-๙]/g, (c) => String(c.charCodeAt(0) - 0x0e50))

export const composeSchema = (n: number) => ({
  type: 'object',
  properties: {
    shots: {
      type: 'array', minItems: n, maxItems: n,
      items: {
        type: 'object',
        properties: {
          n: { type: 'number' },
          focus: str, // สายตาคนดูควรไปที่อะไรในช็อตนี้ (เหตุผลการจัดเฟรม)
          keep: { type: 'boolean' }, // true = คง HUD/เอฟเฟกต์เดิมจากขั้นจัดภาพทั้งหมด
          hudType: en(['', ...HUDS]), hudText: str, hudValue: { type: 'number' },
          fx: { type: 'array', items: en(SHOT_FX), maxItems: 2 },
          big: str, stamp: str, label: str, date: str,
          versus: { type: 'array', items: str, maxItems: 2 },
          number: { type: 'object', properties: { to: { type: 'number' }, label: str, unit: str, prefix: str } },
          bars: { type: 'object', properties: { title: str, unit: str, items: { type: 'array', maxItems: 4, items: { type: 'object', properties: { name: str, value: { type: 'number' } } } } } },
          timeline: { type: 'object', properties: { now: { type: 'number' }, points: { type: 'array', maxItems: 4, items: { type: 'object', properties: { year: str, text: str } } } } },
        },
        required: ['n', 'focus', 'keep'],
      },
    },
  },
  required: ['shots'],
})

/** เบาะแสจากบทที่โค้ดหาให้ (0 Neurons): ช่วยให้โมเดลเห็นว่าช็อตไหนมีข้อมูลให้ขึ้นจอได้จริง */
export function cuesOf(say: string, scene: string, prevScene: string): string[] {
  const t = toArabic(say), cues: string[] = []
  const nums = [...new Set(t.replace(/,/g, '').match(/\d+(?:\.\d+)?/g) ?? [])].slice(0, 3)
  if (nums.length) cues.push(`ตัวเลขในบท=${nums.join('/')}`)
  if (scene && scene !== prevScene) cues.push('ต้นฉากใหม่')
  if (/เทียบ|ต่างกัน|\bvs\b|ชนะ|แพ้|ดีกว่า|แย่กว่า|มากกว่า|น้อยกว่า|ฝั่ง/i.test(t)) cues.push('มีการเทียบ')
  if (/พ\.ศ\.|ค\.ศ\.|ปีที่แล้ว|ศตวรรษ|เมื่อ\s*\d|ปี\s*\d{2,4}|ทศวรรษ/.test(t)) cues.push('มีเวลา/ยุค')
  if (/“[^”]+”/.test(say)) cues.push('มีบทสนทนา')
  if (/ความลับ|ที่แท้|ความจริงคือ|แต่แล้ว|ไม่คาดคิด|ผิดคาด|กลับกลาย/.test(t)) cues.push('จุดหักมุม')
  return cues
}

const field = (s: Obj, a: string, b?: string) => (typeof s[a] === 'string' ? (s[a] as string) : b && typeof s[b] === 'string' ? (s[b] as string) : '')
const cut = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '')

export function buildComposeMessages(raw: unknown, req: DirectorRequest) {
  const r = isObj(raw) ? raw : {}
  const shots = (Array.isArray(r.shots) ? r.shots : []).filter(isObj)
  const user = req.source === 'user'
  const rows = shots.map((s, i) => {
    const cur: string[] = []
    const hud = isObj(s.hud) ? String(s.hud.type ?? '') : field(s, 'hudType')
    if (hud) cur.push(`HUD=${hud}`)
    const fx = Array.isArray(s.fx) ? s.fx.filter((x) => typeof x === 'string').join('+') : ''
    if (fx) cur.push(`fx=${fx}`)
    const card = isObj(s.card) || field(s, 'cardTitle') || (Array.isArray(s.cardLines) && s.cardLines.length)
    if (card) cur.push('มีการ์ดข้อมูลแล้ว(โซนบนเต็ม)')
    return {
      n: i + 1, scene: cut(s.scene, 30), view: field(s, 'view'), mood: field(s, 'mood'),
      say: cut(s.say, 110), cues: cuesOf(String(s.say ?? ''), cut(s.scene, 60), i ? cut(shots[i - 1].scene, 60) : ''), now: cur,
    }
  })
  const total = rows.length
  return [
    {
      role: 'system',
      content: `คุณคือผู้กำกับองค์ประกอบเฟรม (Frame Composer) ของหนังการ์ตูนกระดาษตัดแนวตั้ง 9:16 ภาพ ฉาก กล้อง ท่าทางถูกจัดเสร็จแล้ว หน้าที่เดียวของคุณคือตัดสิน "ชั้นบนจอ" ของทั้งเรื่องในครั้งเดียว: HUD, เอฟเฟกต์เต็มจอ, ข้อความใหญ่, ตราประทับ, ป้ายหัวฉาก, ป้ายวันที่, ป้ายเทียบ (versus), ตัวเลขใหญ่, แท่งเปรียบเทียบ, เส้นเวลา ห้ามเขียนหรือแก้บท ตอบ JSON ตาม schema เท่านั้น ใส่ n ให้ตรงเลขช็อต (${total} ช็อต)

วิธีคิด (ทำในใจ ไม่ต้องเขียนออกมา):
1) อ่านทั้งเรื่องก่อน แล้วหา "จุดที่ชั้นบนจอช่วยเล่าจริง" เช่น ฮุกช็อต 1, ต้นฉากใหม่, ตัวเลข/ข้อมูลที่บทพูดออกมาจริง, จุดหักมุม, การเทียบสองอย่าง, ปิดเรื่อง เบาะแสที่โค้ดหาให้อยู่ใน cues ของแต่ละช็อต
2) ช็อตที่ภาพกับบทเล่าครบแล้ว ให้ปล่อยว่าง นี่คือคำตอบที่ดี ไม่มีโควตา "ราวหนึ่งในสาม" ใส่เท่าที่ช่วยเล่าเรื่อง
3) แต่ละชั้นที่ใส่ต้องตอบได้ว่าคนดูควรมองอะไรในช็อตนั้น เขียนเหตุผลสั้นๆ ใน focus (ไม่เกิน 40 ตัวอักษร) ทุกช็อต แม้ไม่ได้ใส่อะไร (เช่น "ดูสีหน้าตัวละคร")
4) จังหวะ: ชั้นหนัก (ข้อความใหญ่ แท่ง เส้นเวลา ตัวเลข versus การ์ด) ไม่เกิน 2 ช็อตติดกัน แล้วพักให้ภาพหายใจ; HUD ชนิดเดียวกันห้ามติดกัน; กรอบหนัก (warning target scan rec countdown) ห้ามติดกัน

${LAYOUT_GUIDE}

กติกาตำแหน่ง:
- โซนบนมี 1 อย่างหลักต่อช็อต อย่าใส่ ข้อความใหญ่ + แท่ง + ตัวเลข ซ้อนกัน (ยกเว้น label ร่วมกับ big ได้)
- ช็อตที่มี "การ์ดข้อมูลแล้ว" ห้ามใส่ big/stamp/label/date/versus/number/bars/timeline ใส่ได้เฉพาะ HUD (เอนจินย้ายลงชั้นล่างเอง) และเอฟเฟกต์เบา
- ช็อต view = close/face ห้ามใส่ big/number/bars/timeline/versus (ทับใบหน้า) ใช้ HUD/เอฟเฟกต์ได้
- stamp ใช้ได้เฉพาะจุดตัดสิน/เฉลยครั้งสองครั้งทั้งเรื่อง (เช่น "ผิด!", "จริง")

กติกาข้อความ (สำคัญ):
- ทุกข้อความและตัวเลขบนจอต้องมาจาก say ของช็อตนั้น หรือข้อมูลจากผู้ใช้เท่านั้น ห้ามแต่งตัวเลข ปี ชื่อ ราคา${user ? '\n- โหมด USER SCRIPT: ข้อความทุกชิ้นต้องคัดจาก say ของช็อตนั้นตรงตัวเท่านั้น ห้ามถอดความ ห้ามเพิ่มคำ ห้ามเพิ่มชื่อสถานที่ที่บทไม่พูด' : ''}
- big: ไม่เกิน 2 บรรทัด คั่นด้วย | บรรทัดละไม่เกิน 12 ตัวอักษร (คำสำคัญของบทช็อตนั้น) / stamp ไม่เกิน 10 / label ไม่เกิน 24 (ชื่อหัวฉาก) / date ไม่เกิน 16
- versus: 2 ป้ายสั้นๆ (ไม่เกิน 12 ตัวอักษร) เฉพาะเมื่อบทเทียบสองสิ่งจริง
- number: ใส่เฉพาะตัวเลขสำคัญที่บทพูด (to = ค่าตัวเลข) ไม่ใช่ทุกตัวเลข; bars: 2-4 แท่งเมื่อบทให้ตัวเลขเปรียบเทียบครบ; timeline: 2-4 จุดเมื่อบทเล่าลำดับเวลา/ปี
- ไม่ใช้ field ไหน ให้เว้นว่าง ("" หรือ []) number.to = 0 และ bars/timeline เป็นรายการว่าง

เอฟเฟกต์เต็มจอ (fx ไม่เกิน 2/ช็อต) แยกบทบาท: (1) โทนสีประจำฉาก warm cold night dark memory bloom vignette ใช้โทนเดียวกันทั้งฉาก (2) บรรยากาศตามสถานที่ rain snow motes dust sparkle fireflies (3) เน้นอารมณ์ impact heartbeat suspense shockwave flash เฉพาะพีค 1-3 ครั้งต่อเรื่อง ห้ามใช้ร่วมกับข้อความบนจอ · ${FX_HINT}
HUD (hudType/hudText/hudValue): เลือกตามเหตุการณ์ในบท ไม่ใช่ตามโควตา · ${HUD_HINT} · hudText ภาษาไทยสั้นไม่เกิน 24 ตัวอักษร · hudValue 1-100 เฉพาะเมื่อบทบอกตัวเลขนั้น นอกนั้น 0
keep=true คือคงชั้นเดิม (HUD/เอฟเฟกต์ ตามช่อง now) ของช็อตนั้น ถ้าพอใจของเดิม; keep=false คือใช้ที่คุณเลือกแทนของเดิมทั้งหมด (เว้นว่าง = ไม่มี)

แนวเรื่อง: ${field(r, 'mode') || 'mix'} / อารมณ์: ${cut(r.tone, 60) || 'ตามบท'} / ตอนจบ: ${field(r, 'ending') || 'question'}`,
    },
    {
      role: 'user',
      content: `หัวข้อ: ${req.topic}${req.brief ? `\nข้อเท็จจริง/ข้อห้ามจากผู้ใช้: ${req.brief}` : ''}\nช็อตทั้งหมด (now = ชั้นที่ผู้กำกับภาพเลือกไว้):\n${JSON.stringify(rows)}\n\nจัดองค์ประกอบเฟรมทั้ง ${total} ช็อตตอนนี้`,
    },
  ]
}

/** รวมผลเข้ากับ raw ก่อน normalizePlan (ข้อความ/ตัวเลขจะถูกตรวจที่มาใน normalizePlan อีกชั้น) */
export function mergeComposition(raw: unknown, composed: unknown): { raw: unknown; applied: number; overlays: number } {
  const r = isObj(raw) ? raw : {}
  const base = (Array.isArray(r.shots) ? r.shots : []).filter(isObj)
  const byN = new Map<number, Obj>()
  for (const d of isObj(composed) && Array.isArray(composed.shots) ? composed.shots : []) if (isObj(d)) byN.set(Number(d.n), d)
  let applied = 0, overlays = 0
  const shots = base.map((s, i) => {
    const d = byN.get(i + 1)
    if (!d) return s
    applied++
    const out: Obj = { ...s }
    const focus = cut(d.focus, 90)
    if (focus) out.compose = focus
    if (d.keep !== true) {
      delete out.hud
      out.hudType = typeof d.hudType === 'string' ? d.hudType : ''
      out.hudText = typeof d.hudText === 'string' ? d.hudText : ''
      out.hudValue = typeof d.hudValue === 'number' ? d.hudValue : 0
      out.fx = Array.isArray(d.fx) ? d.fx.filter((x) => typeof x === 'string').slice(0, 2) : []
    }
    for (const k of OVERLAY_KEYS) {
      const v = d[k]
      const has = typeof v === 'string' ? !!v.trim()
        : Array.isArray(v) ? v.some((x) => typeof x === 'string' && x.trim())
        : isObj(v) ? (k === 'number' ? typeof v.to === 'number' && v.to !== 0 : Array.isArray(v.items) ? v.items.length > 0 : Array.isArray(v.points) ? v.points.length > 0 : false)
        : false
      if (has) { out[k] = v; overlays++ }
    }
    return out
  })
  return { raw: { ...r, shots }, applied, overlays }
}
