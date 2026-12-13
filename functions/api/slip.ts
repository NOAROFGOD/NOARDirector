import { guard, json, readJson, HttpError } from '../../server/lib'
import { RECEIVER_NAME, promptpay } from '../../shared/promptpay'
import { PLANS } from '../../shared/plans'
import { clean, ensureSlipSchema, nameMatch, qrRef, readSlip, thaiTime } from '../../server/slip'
import { grant } from '../../server/grant'

// POST /api/slip — {plan} สร้างคำสั่งซื้อ · {orderId,image,qr} ส่งสลิปตรวจ
export const onRequestPost = guard(async ({ request, env, user }, db) => {
  const b = (await readJson(request, 1_800_000)) as { plan?: string; orderId?: string; image?: string; qr?: string }
  const u = user!
  if (u.plan === 'admin') throw new HttpError(400, 'bad_request', 'บัญชีแอดมินไม่ต้องชำระ')
  await ensureSlipSchema(db)
  if (!b.orderId) {
    const plan = b.plan === 'pro' ? 'pro' : 'plus'
    if (u.plan === 'pro' && plan === 'plus') throw new HttpError(400, 'bad_request', 'บัญชีเป็น Pro อยู่แล้ว')
    const id = crypto.randomUUID()
    const price = PLANS[plan].price
    await db.prepare('INSERT INTO pay_orders VALUES (?,?,?,?,?)').bind(id, u.id, plan, price, Date.now()).run()
    return json({ orderId: id, price, qr: promptpay(price) })
  }
  const o = await db.prepare('SELECT * FROM pay_orders WHERE id=? AND user=?').bind(b.orderId, u.id).first<{ id: string; plan: 'plus' | 'pro'; price: number; created: number }>()
  if (!o) throw new HttpError(404, 'not_found', 'ไม่พบคำสั่งซื้อ')
  const image = String(b.image ?? '')
  if (!image.startsWith('data:image/jpeg;base64,') || image.length > 1_500_000) throw new HttpError(400, 'bad_request', 'ไฟล์สลิปไม่ถูกต้องหรือใหญ่เกินไป')
  const sent = await db.prepare('SELECT COUNT(*) AS n FROM slips WHERE order_id=?').bind(o.id).first<{ n: number }>()
  if ((sent?.n ?? 0) >= 3) throw new HttpError(429, 'quota', 'ตรวจครบ 3 ครั้งแล้ว ติดต่อแอดมิน')

  const r = await readSlip(env, image)
  const fromQr = clean(qrRef(String(b.qr ?? '').slice(0, 500)))
  const read = clean(r.ref)
  const amount = Number(String(r.amount ?? '').replace(/,/g, ''))
  const paid = thaiTime(r.datetime)
  const why: string[] = []
  if (!fromQr || !read || !amount || Number.isNaN(paid) || !r.receiver) why.push('ไม่พบสลิปหรืออ่านข้อมูลไม่ครบ')
  else {
    if (fromQr !== read) why.push('เลขอ้างอิงไม่ตรงกับ QR')
    if (!nameMatch(r.receiver, (env as { PAY_RECEIVER_NAME?: string }).PAY_RECEIVER_NAME || RECEIVER_NAME)) why.push('ชื่อผู้รับเงินไม่ตรง')
    if (Math.round(amount * 100) !== Math.round(o.price * 100)) why.push('ยอดเงินไม่ตรง')
    if (Math.abs(paid - o.created) > 10 * 60_000) why.push('เวลาโอนเกิน 10 นาที')
  }
  const ref = fromQr || read || null
  if (ref && (await db.prepare("SELECT 1 AS x FROM slips WHERE ref=? AND status='passed'").bind(ref).first())) why.push('สลิปนี้ถูกใช้แล้ว')

  const save = (status: string, reason: string) => db.prepare('INSERT INTO slips VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind(crypto.randomUUID(), o.id, u.id, o.plan, o.price, new Date().toISOString(), r.sender ?? null, amount || null, r.datetime ?? null, ref, status, reason, image).run()
  let passed = !why.length
  if (passed) {
    try { await save('passed', '') } catch { passed = false; why.push('Ref หรือคำสั่งซื้อถูกใช้แล้ว') }
  }
  if (passed) await grant(db, u.id, o.plan)
  else await save('failed', why.join(', '))
  return json({ passed, reason: why.join(', ') })
})
