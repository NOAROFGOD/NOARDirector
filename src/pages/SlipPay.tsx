import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { call } from '../api'
import { PLANS } from '../../shared/plans'

const loadQr = () => new Promise<any>((ok) => {
  const w = window as any
  if (w.jsQR) return ok(w.jsQR)
  const s = document.createElement('script')
  s.src = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js'
  s.onload = () => ok(w.jsQR); s.onerror = () => ok(null)
  document.head.appendChild(s)
})

async function prepare(file: File) {
  const bmp = await createImageBitmap(file)
  const draw = (max: number) => {
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
    const c = document.createElement('canvas')
    c.width = bmp.width * k; c.height = bmp.height * k
    const x = c.getContext('2d')!
    x.drawImage(bmp, 0, 0, c.width, c.height)
    return { c, x }
  }
  const big = draw(2000)
  const jsQR = await loadQr()
  const d = big.x.getImageData(0, 0, big.c.width, big.c.height)
  return { qr: (jsQR?.(d.data, d.width, d.height)?.data ?? '') as string, image: draw(1400).c.toDataURL('image/jpeg', 0.8) }
}

export default function SlipPay() {
  const plan = useSearchParams()[0].get('plan') === 'pro' ? 'pro' : 'plus'
  const [order, setOrder] = useState<{ orderId: string; price: number; qr?: string } | null>(null)
  const [msg, setMsg] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const run = async (f: () => Promise<void>) => {
    setBusy(true); setMsg('')
    try { await f() } catch (e) { setMsg(e instanceof Error ? e.message : 'ทำรายการไม่สำเร็จ') }
    finally { setBusy(false) }
  }
  const send = () => run(async () => {
    if (!file) throw new Error('แนบสลิปก่อน')
    const r = await call<{ passed: boolean; reason: string }>('/api/slip', 'POST', { orderId: order!.orderId, ...(await prepare(file)) })
    setMsg(r.passed ? 'ตรวจผ่าน ได้รับยศแล้ว' : `ไม่ผ่าน: ${r.reason}`)
    if (r.passed) setTimeout(() => window.location.assign('/account'), 1500)
  })
  return (
    <div className="mx-auto max-w-sm space-y-4 text-center">
      <h1 className="text-xl font-semibold text-ink-100">ชำระเงิน {PLANS[plan].name} · {PLANS[plan].price} ฿</h1>
      {!order ? (
        <button disabled={busy} onClick={() => run(async () => setOrder(await call('/api/slip', 'POST', { plan })))} className="w-full rounded-lg bg-gold-500 py-3 font-semibold text-white">แสดง QR พร้อมเพย์</button>
      ) : (
        <>
          <img src="/pay-qr.jpg" alt="QR พร้อมเพย์" className="mx-auto w-72 bg-white" />
          <p className="text-lg font-bold text-ink-100">ใส่ยอด {order.price} บาท</p>
          <a href="/pay-qr.jpg" download="noar-pay-qr.jpg" className="block text-sm underline">บันทึกรูป QR แล้วเปิดจากแอปธนาคาร</a>
          <p className="text-sm text-ink-100">ผู้รับ: นาย สิรภัทร นิตทิม</p>
          <p className="text-sm text-ink-300">โอนภายใน 10 นาที แล้วแนบสลิป</p>
          <input type="file" accept="image/*" disabled={busy} className="field" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setMsg('') }} />
          <button disabled={busy} onClick={send} className="w-full rounded-lg bg-gold-500 py-3 font-semibold text-white disabled:opacity-50">ตรวจสอบรายการ</button>
        </>
      )}
      {busy && <p className="text-sm text-ink-400">กำลังตรวจ…</p>}
      {msg && <p className="text-sm text-ink-100">{msg}</p>}
    </div>
  )
}
