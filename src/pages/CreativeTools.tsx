import { useEffect, useRef, useState } from 'react'
import { Activity, AudioLines, Box, CheckCircle2, Cpu, Film, Layers3, Play, RefreshCw, Sparkles, Upload } from 'lucide-react'
import { Badge, Button, Card, PageHeader, Panel } from '../components/ui'
import { browserCapabilities, TOOLKIT, type ToolCheck } from '../creative/toolkit'

export default function CreativeTools() {
  const [checks, setChecks] = useState<ToolCheck[]>([])
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [audioName, setAudioName] = useState('')
  const [audioReady, setAudioReady] = useState(false)
  const wsRef = useRef<{ destroy(): void } | null>(null)
  const urlRef = useRef('')
  const motionRef = useRef<HTMLDivElement>(null)
  const threeRef = useRef<HTMLDivElement>(null)
  const waveRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [motionState, setMotionState] = useState(false)

  const refresh = () => setChecks(browserCapabilities())
  useEffect(() => { refresh(); return () => {
    const host = threeRef.current as (HTMLDivElement & { __stop?: () => void }) | null
    host?.__stop?.()
    wsRef.current?.destroy()
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
  } }, [])

  async function runMotionDemo() {
    if (!motionRef.current) return
    setBusy(true); setNote('กำลังโหลด GSAP…')
    try {
      const { gsap } = await import('gsap')
      gsap.killTweensOf(motionRef.current)
      gsap.fromTo(motionRef.current, { x: -90, rotation: -8, scale: .82, opacity: .35 }, { x: 0, rotation: 0, scale: 1, opacity: 1, duration: 1.15, ease: 'power3.out', onComplete: () => setBusy(false) })
      setMotionState(v => !v); setNote('GSAP ทำงานแล้ว — ตัวอย่าง motion อยู่ใน Browser')
    } catch { setBusy(false); setNote('โหลด GSAP ไม่สำเร็จ ตรวจสอบว่า npm install สำเร็จ') }
  }

  async function runThreeDemo() {
    if (!threeRef.current) return
    setBusy(true); setNote('กำลังโหลด Three.js…')
    try {
      const THREE = await import('three')
      const host = threeRef.current
      const previousStop = (host as HTMLDivElement & { __stop?: () => void }).__stop
      previousStop?.()
      host.replaceChildren()
      const scene = new THREE.Scene(); scene.background = new THREE.Color('#111827')
      const camera = new THREE.PerspectiveCamera(45, 1, .1, 100); camera.position.z = 3.2
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false }); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); renderer.setSize(Math.max(220, host.clientWidth), 220); host.appendChild(renderer.domElement)
      const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(.85, 1), new THREE.MeshStandardMaterial({ color: 0xd6a84b, metalness: .35, roughness: .28, flatShading: true }))
      scene.add(mesh); scene.add(new THREE.AmbientLight(0xffffff, 1.5)); const light = new THREE.DirectionalLight(0xffffff, 2); light.position.set(2, 3, 4); scene.add(light)
      let raf = 0; let alive = true
      const tick = () => { if (!alive) return; mesh.rotation.x += .006; mesh.rotation.y += .012; renderer.render(scene, camera); raf = requestAnimationFrame(tick) }
      tick(); setNote('Three.js ทำงานแล้ว — ฉาก 3D เรนเดอร์ใน Browser')
      const stop = () => { alive = false; cancelAnimationFrame(raf); renderer.dispose(); mesh.geometry.dispose(); (mesh.material as { dispose: () => void }).dispose(); renderer.domElement.remove() }
      const old = (host as HTMLDivElement & { __stop?: () => void }).__stop; old?.(); (host as HTMLDivElement & { __stop?: () => void }).__stop = stop
      setBusy(false)
    } catch { setBusy(false); setNote('เปิด WebGL/Three.js ไม่สำเร็จ อุปกรณ์อาจไม่รองรับ') }
  }

  async function loadAudio(file?: File) {
    if (!file || !waveRef.current) return
    setAudioName(file.name); setAudioReady(false); setNote('กำลังโหลด WaveSurfer.js…')
    wsRef.current?.destroy(); wsRef.current = null
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    const url = URL.createObjectURL(file); urlRef.current = url
    try {
      const WaveSurfer = (await import('wavesurfer.js')).default
      waveRef.current.replaceChildren()
      const ws = WaveSurfer.create({ container: waveRef.current, height: 76, waveColor: '#9ca3af', progressColor: '#d6a84b', cursorColor: '#fff', barWidth: 2, barGap: 2, url })
      wsRef.current = ws
      ws.on('ready', () => { setAudioReady(true); setNote('WaveSurfer พร้อม — แตะ waveform เพื่อเลื่อนตำแหน่งเสียง') })
      ws.on('error', () => setNote('อ่านไฟล์เสียงไม่สำเร็จ'))
    } catch { setNote('โหลด WaveSurfer.js ไม่สำเร็จ ตรวจสอบ dependencies') }
  }

  return <>
    <PageHeader title="Creative Engine Lab" subtitle="เครื่องมือเสริมสำหรับ NOAR — ทดลองความสามารถของ Browser ก่อนเชื่อมเข้ากับสายการผลิตจริง" />
    <div className="mb-5 rounded-xl border border-amber-300/30 bg-amber-50 p-4 text-sm text-amber-900">เครื่องมือเหล่านี้เป็นไลบรารีฝั่งเว็บ ไม่ได้ให้ AI สร้างภาพ/เสียงฟรีโดยอัตโนมัติ และการเรนเดอร์ยังใช้ทรัพยากร CPU/GPU/RAM ของอุปกรณ์</div>
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel title="ตรวจความสามารถอุปกรณ์" action={<Button size="sm" icon={RefreshCw} onClick={refresh}>ตรวจใหม่</Button>}>
        <div className="space-y-3">{checks.map(c => <div key={c.id} className="flex items-start justify-between gap-3"><div><div className="text-sm font-semibold text-ink-100">{c.label}</div><p className="text-xs text-ink-400">{c.detail}</p></div><Badge tone={c.status === 'ready' ? 'green' : c.status === 'limited' ? 'gold' : 'red'}>{c.status}</Badge></div>)}</div>
      </Panel>
      <Panel title="Motion Demo · GSAP" hint="ทดสอบการเคลื่อนไหวบนหน้าเว็บ">
        <div className="flex min-h-36 items-center justify-center overflow-hidden rounded-xl bg-slate-900"><div ref={motionRef} className="grid h-20 w-20 place-items-center rounded-2xl bg-amber-400 text-slate-950 shadow-xl"><Sparkles size={32}/></div></div>
        <Button className="mt-3" icon={Play} disabled={busy} onClick={runMotionDemo}>เล่น Motion</Button>
      </Panel>
      <Panel title="3D Scene Demo · Three.js" hint="สร้างวัตถุ 3D และหมุนแบบ real-time">
        <div ref={threeRef} className="min-h-[220px] overflow-hidden rounded-xl bg-slate-900" />
        <Button className="mt-3" icon={Box} disabled={busy} onClick={runThreeDemo}>สร้างฉาก 3D</Button>
      </Panel>
      <Panel title="Audio Waveform · WaveSurfer.js" hint="ตรวจ waveform และตำแหน่งเสียง">
        <input ref={fileRef} type="file" accept="audio/*" className="hidden" onChange={e => loadAudio(e.target.files?.[0])}/>
        <div className="rounded-xl border border-dashed border-ink-600 p-4 text-center"><AudioLines className="mx-auto mb-2 text-ink-400"/><p className="mb-3 text-sm text-ink-300">{audioName || 'เลือกไฟล์เสียงจากอุปกรณ์'}</p><Button icon={Upload} onClick={() => fileRef.current?.click()}>เลือกไฟล์เสียง</Button></div>
        <div ref={waveRef} className="mt-3 min-h-[76px]" />
        {audioReady && <Badge tone="green">พร้อมเล่น/เลื่อนเสียง</Badge>}
      </Panel>
    </div>
    <Panel title="Tool Registry" hint="ชุดเครื่องมือที่เตรียมเป็น optional adapters — โหลดเฉพาะเมื่อเรียกใช้">
      <div className="grid gap-3 sm:grid-cols-2">{TOOLKIT.map(t => <Card key={t.id} className="p-3"><div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold text-ink-100">{t.name}</span><Badge tone={t.tier === 'Core' ? 'green' : t.tier === 'Fallback' ? 'gold' : 'gray'}>{t.tier}</Badge></div><p className="mt-1 text-xs text-ink-400">{t.role}</p><p className="mt-2 text-[10px] text-ink-500">License: {t.license}</p></Card>)}</div>
    </Panel>
    {note && <p role="status" className="mt-4 rounded-lg bg-ink-850 p-3 text-sm text-ink-200">{note}</p>}
    <p className="mt-4 text-xs leading-relaxed text-ink-500">หมายเหตุ: FFmpeg.wasm ใช้เฉพาะแปลงไฟล์จากโหมดบันทึกสดที่ไม่ใช่ H.264/AAC ส่วน Mediabunny ยังไม่ได้เชื่อมกับตัว export</p>
  </>
}
