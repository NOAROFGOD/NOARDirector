import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { call } from '../api'
import { PLANS } from '../../shared/plans'
import { Button, Container, Group, PageHeader, Row } from '../components/ui'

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
  const ok = msg.startsWith('ตรวจผ่าน')
  return (
    <Container className="!max-w-[520px] pb-24">
      <PageHeader size="md" title={`ชำระเงิน ${PLANS[plan].name}`} subtitle={`${PLANS[plan].price} บาท ต่อ 30 วัน โอนผ่านพร้อมเพย์แล้วแนบสลิป`} />
      <div className="space-y-5">
        {!order ? (
          <Button variant="primary" className="w-full !py-3.5" disabled={busy} onClick={() => run(async () => setOrder(await call('/api/slip', 'POST', { plan })))}>แสดง QR พร้อมเพย์</Button>
        ) : (
          <>
            <div className="rounded-card bg-ink-800 p-6 text-center sm:p-8">
              <img src="/pay-qr.jpg" alt="QR พร้อมเพย์" className="mx-auto w-full max-w-[280px] rounded-2xl bg-white p-3" />
              <p className="mt-6 text-[28px] font-semibold leading-tight">ใส่ยอด {order.price} บาท</p>
              <a href="/pay-qr.jpg" download="noar-pay-qr.jpg" className="link mt-2 text-[15px]">บันทึกรูป QR แล้วเปิดจากแอปธนาคาร</a>
            </div>
            <Group>
              <Row label="ผู้รับ">นาย สิรภัทร นิตทิม</Row>
              <Row label="เวลาที่โอน">ภายใน 10 นาที</Row>
            </Group>
            <div className="rounded-tile bg-ink-800 p-6">
              <label htmlFor="slip" className="label">แนบสลิปโอนเงิน</label>
              <input id="slip" type="file" accept="image/*" disabled={busy} className="field bg-white file:mr-4 file:rounded-full file:border-0 file:bg-ink-700 file:px-4 file:py-1.5 file:text-[13px] file:text-ink-100" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setMsg('') }} />
            </div>
            <Button variant="primary" className="w-full !py-3.5" disabled={busy || !file} onClick={send}>{busy ? 'กำลังตรวจ…' : 'ตรวจสอบรายการ'}</Button>
          </>
        )}
        {busy && !order && <p role="status" className="text-center text-[14px] text-ink-400">กำลังสร้างรายการ…</p>}
        {msg && <p role="status" className={`rounded-2xl px-4 py-3 text-center text-[15px] ${ok ? 'bg-[#34c759]/15 text-[#1d7a36]' : 'bg-[#ff3b30]/10 text-[#d70015]'}`}>{msg}</p>}
      </div>
    </Container>
  )
}
