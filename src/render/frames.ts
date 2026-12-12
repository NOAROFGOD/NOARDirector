// แหล่งภาพ: ใช้เอนจิน public/engine ตัวเดียวกับพรีวิว วาดเฟรมที่เวลา t แบบกำหนดผลได้ (เฟรมเดิม = ภาพเดิมเสมอ จึงทำต่อจากจุดค้างได้)
import type { Production } from '../../shared/director'
import { toEngine } from '../engine/adapter'
import { OUT } from './types'

const CUT_W = 0.3

export class FrameSource {
  readonly canvas: HTMLCanvasElement
  private frame: HTMLIFrameElement | null = null
  private win: any = null
  private g: CanvasRenderingContext2D
  private cuts: number[] = []
  private ease: (k: number) => number = (k) => k
  warn = ''

  constructor() {
    this.canvas = document.createElement('canvas')
    this.canvas.width = OUT.width
    this.canvas.height = OUT.height
    const g = this.canvas.getContext('2d', { alpha: false })
    if (!g) throw new Error('เบราว์เซอร์สร้างผืนวาดภาพไม่ได้')
    this.g = g
  }

  async init(p: Production) {
    // GSAP ใช้เฉพาะคำนวณ easing (ผลคงที่ต่อเฟรม จึงทำต่องานค้างได้) โหลดไม่ได้ใช้แบบเส้นตรง
    try { this.ease = (await import('gsap')).gsap.parseEase('power1.inOut') } catch (e) { console.warn('gsap', e) }
    const f = document.createElement('iframe')
    f.src = '/engine/index.html'
    f.title = 'render-engine'
    f.setAttribute('aria-hidden', 'true')
    f.tabIndex = -1
    f.style.cssText = 'position:fixed;left:-9999px;top:0;width:10px;height:10px;opacity:0;pointer-events:none'
    await new Promise<void>((ok, no) => {
      f.onload = () => ok()
      f.onerror = () => no(new Error('โหลดเอนจินภาพไม่ได้'))
      setTimeout(() => no(new Error('โหลดเอนจินภาพนานเกินไป')), 20000)
      document.body.appendChild(f)
    })
    this.frame = f
    const win = f.contentWindow as any
    if (!win?.ready) throw new Error('ไม่พบเอนจินที่ /engine')
    await win.ready
    const catalog = win.CATALOG.data()
    const out = toEngine(p, catalog)
    const r = await win.OP.load(out.story, out.timing)
    if (r.errors.length) {
      console.error('NOAR renderer validation failed', r.errors)
      throw new Error(`ข้อมูลภาพไม่ผ่าน Renderer Validation: ${r.errors.slice(0, 8).join(' | ')}`)
    }
    this.win = win
    this.cuts = out.cuts
  }

  /** วาดเฟรมที่ n ลง canvas ของเรา */
  draw(n: number, fps: number) {
    const t = n / fps
    const { g } = this
    this.win.OP.draw(t)
    g.drawImage(this.win.document.getElementById('cv'), 0, 0, OUT.width, OUT.height)
    const cut = this.cuts.find((c) => Math.abs(t - c) < CUT_W)
    if (cut !== undefined) {
      const k = this.ease((t - cut + CUT_W) / (CUT_W * 2))
      const x = OUT.width * 1.25 - k * OUT.width * 2.5
      g.fillStyle = '#2a1a12'
      g.beginPath()
      g.moveTo(x + 90, 0); g.lineTo(x + OUT.width * 1.25 + 90, 0); g.lineTo(x + OUT.width * 1.25 - 90, OUT.height); g.lineTo(x - 90, OUT.height)
      g.fill()
    }
  }

  dispose() {
    this.frame?.remove()
    this.frame = null
    this.win = null
  }
}
