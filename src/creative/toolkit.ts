/** NOAR Browser Creative Toolkit — optional adapters; existing renderer remains the source of truth. */
export type ToolStatus = 'ready' | 'limited' | 'unsupported' | 'not-loaded'
export interface ToolCheck { id: string; label: string; purpose: string; status: ToolStatus; detail: string }

export function browserCapabilities(): ToolCheck[] {
  const w = window as Window & { VideoEncoder?: unknown; VideoDecoder?: unknown; AudioEncoder?: unknown; OffscreenCanvas?: unknown; crossOriginIsolated?: boolean }
  const webgl = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) } catch { return false } })()
  const codecs = !!(w.VideoEncoder && w.VideoDecoder && w.AudioEncoder)
  return [
    { id: 'webcodecs', label: 'WebCodecs', purpose: 'เข้ารหัส/ถอดรหัสวิดีโอด้วยความสามารถของเบราว์เซอร์', status: codecs ? 'ready' : 'limited', detail: codecs ? 'พบ VideoEncoder, VideoDecoder และ AudioEncoder' : 'ไม่พบ API ครบทุกตัว; ใช้เส้นทางสำรองของ NOAR' },
    { id: 'webgl', label: 'WebGL', purpose: 'เรนเดอร์ฉากและเอฟเฟกต์ 2D/3D', status: webgl ? 'ready' : 'unsupported', detail: webgl ? 'เบราว์เซอร์เปิดใช้ WebGL ได้' : 'อุปกรณ์นี้ไม่มี WebGL ที่ใช้งานได้' },
    { id: 'offscreen', label: 'OffscreenCanvas', purpose: 'ย้ายงานวาดบางส่วนออกจาก UI thread', status: w.OffscreenCanvas ? 'ready' : 'limited', detail: w.OffscreenCanvas ? 'รองรับ OffscreenCanvas' : 'ไม่รองรับ; วาดบน Canvas ปกติ' },
    { id: 'isolation', label: 'Cross-Origin Isolation', purpose: 'เพิ่มความสามารถให้ worker/WASM บางประเภท', status: w.crossOriginIsolated ? 'ready' : 'limited', detail: w.crossOriginIsolated ? 'เปิด cross-origin isolation แล้ว' : 'ยังไม่เปิด; SharedArrayBuffer และ FFmpeg multithreading อาจใช้ไม่ได้' },
  ]
}

export const TOOLKIT = [
  { id: 'mediabunny', name: 'Mediabunny', role: 'อ่าน/เขียนและจัดการ media ใน browser', tier: 'Core', license: 'ตรวจสอบเงื่อนไข MPL-2.0 ก่อนแจกจ่าย' },
  { id: 'gsap', name: 'GSAP', role: 'ไทม์ไลน์ motion, easing, camera-like movement', tier: 'Core', license: 'ตรวจสอบเงื่อนไขไลเซนส์ของเวอร์ชันที่ pin' },
  { id: 'three', name: 'Three.js', role: 'ฉาก 3D, กล้อง, แสง และ particle', tier: 'Optional', license: 'MIT' },
  { id: 'wavesurfer', name: 'WaveSurfer.js', role: 'waveform และตรวจตำแหน่งเสียง', tier: 'Optional', license: 'BSD-3-Clause' },
  { id: 'ffmpeg', name: 'FFmpeg.wasm', role: 'แปลง/รวมไฟล์เป็น fallback เมื่อ browser codec ไม่พอ', tier: 'Fallback', license: 'ตรวจสอบ LGPL/GPL build และ codec ที่ฝัง' },
] as const
