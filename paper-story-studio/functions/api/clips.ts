import { guard, json } from '../../server/lib'
import { consume } from '../../server/auth'

// หักโควตา 1 คลิปก่อนเริ่มเรนเดอร์ (ทำต่องานเดิมไม่หักซ้ำ)
export const onRequestPost = guard(async ({ request, user }, db) => {
  await consume(db, user!, request)
  return json({ ok: true })
})
