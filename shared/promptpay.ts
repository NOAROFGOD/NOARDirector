// QR พร้อมเพย์ของร้าน (ถอดจาก QR K+ ของเจ้าของ) เติมยอดเงินแล้วคำนวณ CRC ใหม่
export const RECEIVER_NAME = 'สิรภัทร นิตทิม'
const BASE = '00020101021129390016A0000006770101110315004999115649047530376458' + '02TH'

const crc16 = (s: string) => {
  let c = 0xffff
  for (let i = 0; i < s.length; i++) {
    c ^= s.charCodeAt(i) << 8
    for (let j = 0; j < 8; j++) c = (c & 0x8000 ? (c << 1) ^ 0x1021 : c << 1) & 0xffff
  }
  return c.toString(16).toUpperCase().padStart(4, '0')
}

export function promptpay(amount: number) {
  const a = amount.toFixed(2)
  const s = BASE.replace('010211', '010212').replace('5802TH', `54${String(a.length).padStart(2, '0')}${a}5802TH`) + '6304'
  return s + crc16(s)
}
export const staticPayload = () => BASE + '6304' + crc16(BASE + '6304')
