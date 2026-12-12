import { useEffect, useRef } from 'react'

/** คลื่นเสียงของไฟล์ที่ส่งออก แตะเพื่อเลื่อน/ฟังจุดนั้น ใช้ตรวจจังหวะเสียง */
export default function Waveform({ blob }: { blob: Blob }) {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let dead = false
    let ws: { destroy(): void; playPause(): unknown } | null = null
    const url = URL.createObjectURL(blob)
    const el = host.current
    const play = () => { void ws?.playPause() }
    import('wavesurfer.js').then(({ default: W }) => {
      if (dead || !el) return
      const w = W.create({ container: el, height: 48, waveColor: '#9ca3af', progressColor: '#d6a84b', url })
      w.on('error', (e: unknown) => console.warn('waveform', e))
      ws = w
      el.addEventListener('click', play)
    }).catch((e) => console.warn('waveform', e))
    return () => { dead = true; el?.removeEventListener('click', play); ws?.destroy(); URL.revokeObjectURL(url) }
  }, [blob])
  return <div ref={host} />
}
