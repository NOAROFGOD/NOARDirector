// ค่าที่เก็บในเครื่อง (localStorage) แบบไม่พังเมื่อเก็บไม่ได้ (โหมดส่วนตัว / ที่เก็บเต็ม)

export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch { return fallback }
}
export function writeJson(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true } catch { return false }
}

const PINS = 'noar.pins'
export const readPins = (): string[] => {
  const v = readJson<unknown>(PINS, [])
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
}
/** สลับปักหมุด คืนรายการใหม่ */
export function togglePin(id: string): string[] {
  const cur = readPins()
  const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]
  writeJson(PINS, next)
  return next
}

const MOTION = 'noar.reduceMotion'
export const readReduceMotion = () => readJson<boolean>(MOTION, false) === true
export function applyReduceMotion(on: boolean) {
  try { document.documentElement.toggleAttribute('data-reduce-motion', on) } catch { /* ไม่มี DOM */ }
}
export function setReduceMotion(on: boolean) {
  writeJson(MOTION, on)
  applyReduceMotion(on)
}

const COVER = 'noar-cover:'
function keys(prefix: string) {
  const out: string[] = []
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith(prefix)) out.push(k) } } catch { /* ไม่มีที่เก็บ */ }
  return out
}
/** จำนวนและขนาด (ไบต์โดยประมาณ) ของภาพปกที่แคชไว้ */
export function coverCacheInfo() {
  const ks = keys(COVER)
  let bytes = 0
  try { ks.forEach((k) => { bytes += (k.length + (localStorage.getItem(k)?.length ?? 0)) * 2 }) } catch { /* ข้าม */ }
  return { count: ks.length, bytes }
}
export function clearCoverCache() {
  const ks = keys(COVER)
  try { ks.forEach((k) => localStorage.removeItem(k)) } catch { /* ข้าม */ }
  return ks.length
}
export function localStorageBytes() {
  let n = 0
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; n += (k.length + (localStorage.getItem(k)?.length ?? 0)) * 2 } } catch { /* ข้าม */ }
  return n
}
export const fmtBytes = (b: number) => (b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(1)} MB`)

/** ดาวน์โหลดข้อความเป็นไฟล์ */
export function saveText(name: string, text: string, type = 'text/plain;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); return true } catch {
    try {
      const t = document.createElement('textarea')
      t.value = text
      t.style.position = 'fixed'
      t.style.opacity = '0'
      document.body.appendChild(t)
      t.select()
      const ok = document.execCommand('copy')
      t.remove()
      return ok
    } catch { return false }
  }
}

/** ชื่อไฟล์ที่ปลอดภัย (ตัวอักษร ตัวเลข เว้นวรรค . _ -) */
export const safeName = (s: string) => (s.replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 60) || 'noar')
