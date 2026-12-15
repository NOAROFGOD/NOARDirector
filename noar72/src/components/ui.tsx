import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react'
import { ChevronRight, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'

export const cn = (...v: (string | false | null | undefined)[]) => v.filter(Boolean).join(' ')

/* ───────── โครงหน้า: Section เต็มความกว้าง + Container กลางหน้า แบบ apple.com ───────── */

export function Container({ children, className, wide }: { children: ReactNode; className?: string; wide?: boolean }) {
  return <div className={cn('mx-auto w-full px-5 sm:px-8', wide ? 'max-w-wide' : 'max-w-page', className)}>{children}</div>
}

/** แถบเนื้อหาเต็มจอ สลับพื้นขาว / เทา / ดำ เหมือนหน้าสินค้าของ Apple */
export function Section({
  tone = 'white', wide, className, innerClassName, children, ...rest
}: { tone?: 'white' | 'gray' | 'black'; wide?: boolean; className?: string; innerClassName?: string; children: ReactNode } & Omit<HTMLAttributes<HTMLElement>, 'className'>) {
  const bg = tone === 'gray' ? 'bg-ink-800' : tone === 'black' ? 'bg-black text-ink-800' : 'bg-white'
  return (
    <section {...rest} className={cn(bg, 'py-12 sm:py-16', className)}>
      <Container wide={wide} className={innerClassName}>{children}</Container>
    </section>
  )
}

/** หัวหน้า: พาดหัวใหญ่กลางหน้า + คำอธิบายสีเทา + ปุ่มทรงแคปซูล */
export function PageHeader({
  title, subtitle, actions, align = 'center', size = 'lg',
}: {
  title: string
  subtitle?: string
  actions?: ReactNode
  align?: 'center' | 'left'
  size?: 'lg' | 'md'
  icon?: LucideIcon
  eyebrow?: string
}) {
  const c = align === 'center'
  return (
    <header className={cn('pb-8 pt-10 sm:pb-10 sm:pt-14', c && 'hero-stage text-center')}>
      <h1 className={cn('font-display font-semibold text-ink-100 [text-wrap:balance]',
        size === 'lg' ? 'text-[34px] leading-[1.18] tracking-[-0.01em] sm:text-[44px] lg:text-hero' : 'text-[30px] leading-[1.2] tracking-[-0.01em] sm:text-[40px]')}>
        {title}
      </h1>
      {subtitle && <p className={cn('mt-3 text-[19px] leading-[1.45] text-ink-400 sm:text-lead [text-wrap:balance]', c && 'mx-auto max-w-2xl')}>{subtitle}</p>}
      {actions && <div className={cn('mt-6 flex flex-wrap items-center gap-3', c && 'justify-center')}>{actions}</div>}
    </header>
  )
}

/* ───────── ปุ่มและลิงก์ ───────── */

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger'

export function Button({
  variant = 'secondary', size = 'md', icon: Icon, className, children, ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' | 'md'; icon?: LucideIcon }) {
  const styles: Record<BtnVariant, string> = {
    primary: 'bg-gold-500 text-white hover:bg-gold-600',
    secondary: 'bg-transparent text-gold-300 ring-1 ring-inset ring-gold-500 hover:bg-gold-500 hover:text-white',
    ghost: 'bg-transparent text-gold-300 hover:underline',
    danger: 'bg-transparent text-[#d70015] ring-1 ring-inset ring-[#d70015]/60 hover:bg-[#d70015] hover:text-white',
  }
  return (
    <button
      {...rest}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-full font-normal transition active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-40',
        size === 'sm' ? 'px-4 py-1.5 text-[13px]' : 'px-[22px] py-[10px] text-[15px] sm:text-[17px]',
        styles[variant],
        className,
      )}
    >
      {Icon && <Icon size={size === 'sm' ? 14 : 17} />}
      {children}
    </button>
  )
}

/** ลิงก์ “ดูเพิ่มเติม ›” แบบ apple.com */
export function TextLink({ to, onClick, children, className }: { to?: string; onClick?: () => void; children: ReactNode; className?: string }) {
  const cls = cn('link group text-[17px]', className)
  const inner = <>{children}<ChevronRight size={16} className="mt-px transition group-hover:translate-x-0.5" /></>
  return to ? <Link to={to} className={cls}>{inner}</Link> : <button type="button" onClick={onClick} className={cls}>{inner}</button>
}

/* ───────── การ์ด / ทาย ───────── */

export function Card({ children, className, onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return (
    <div
      onClick={onClick}
      className={cn('rounded-tile bg-ink-800', onClick && 'cursor-pointer transition hover:bg-ink-700', className)}
    >
      {children}
    </div>
  )
}

/** ทายเทา มุมโค้ง หัวข้อใหญ่ ใช้เป็นบล็อกหลักของทุกหน้า (tone="white" เมื่อวางบนพื้นเทา) */
export function Panel({
  title, hint, action, children, className, bodyClassName, tone = 'gray',
}: {
  title?: string
  hint?: string
  step?: number
  action?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
  tone?: 'gray' | 'white'
}) {
  return (
    <section className={cn('rounded-tile', tone === 'gray' ? 'bg-ink-800' : 'bg-white', className)}>
      {(title || action) && (
        <header className="flex items-start justify-between gap-3 px-6 pt-6 sm:px-8 sm:pt-7">
          <div className="min-w-0">
            <h2 className="text-[21px] font-semibold leading-snug text-ink-100">{title}</h2>
            {hint && <p className="mt-0.5 text-[14px] text-ink-400">{hint}</p>}
          </div>
          {action && <div className="shrink-0 pt-0.5">{action}</div>}
        </header>
      )}
      <div className={bodyClassName ?? 'p-6 sm:p-8'}>{children}</div>
    </section>
  )
}

/** กลุ่มรายการแบบ Settings ของ iOS: แถวสีขาวในกรอบมุมโค้ง คั่นด้วยเส้นบาง */
export function Group({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('divide-y divide-ink-700 overflow-hidden rounded-[18px] bg-white', className)}>{children}</div>
}

export function Row({ label, children, className }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex min-h-[52px] items-center justify-between gap-4 px-5 py-3 text-[15px]', className)}>
      <span className="text-ink-100">{label}</span>
      <span className="min-w-0 break-words text-right text-ink-400">{children}</span>
    </div>
  )
}

/* ───────── ป้ายสถานะ / แถบความคืบหน้า ───────── */

const tones = {
  gold: 'bg-[#0071e3]/10 text-[#0066cc]',
  iris: 'bg-[#af52de]/10 text-[#8944ab]',
  green: 'bg-[#34c759]/15 text-[#1d7a36]',
  red: 'bg-[#ff3b30]/10 text-[#d70015]',
  gray: 'bg-ink-700 text-ink-400',
}

export function Badge({ tone = 'gray', children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12px] font-medium', tones[tone])}>
      {children}
    </span>
  )
}

export function statusTone(s: string): keyof typeof tones {
  if (s === 'done') return 'green'
  if (s === 'rendering') return 'gold'
  if (s === 'failed') return 'red'
  if (s === 'queued') return 'iris'
  return 'gray'
}

export function Progress({ value, tone = 'gold' }: { value: number; tone?: 'gold' | 'green' | 'red' }) {
  const bar = tone === 'green' ? 'bg-[#34c759]' : tone === 'red' ? 'bg-[#ff3b30]' : 'bg-gold-500'
  return (
    <div className="h-1 w-full overflow-hidden rounded-full bg-ink-600/60" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn('h-full rounded-full transition-all duration-500', bar)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  )
}

/* ───────── ตัวเลือก ───────── */

/** แท็บแบบแคปซูลเลื่อนได้ (Segmented ขนาดใหญ่) */
export function Tabs<T extends string>({
  value, onChange, options, className, center,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string; icon?: LucideIcon; badge?: string | number }[]
  className?: string
  center?: boolean
}) {
  return (
    <div className={cn('flex max-w-full', center && 'justify-center', className)}>
      <div role="tablist" className="no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-full bg-ink-700/70 p-1">
        {options.map((o) => {
          const on = o.value === value
          return (
            <button
              key={o.value}
              role="tab"
              type="button"
              aria-selected={on}
              onClick={() => onChange(o.value)}
              className={cn(
                'inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-[14px] transition',
                on ? 'bg-white font-medium text-ink-100 shadow-[0_1px_3px_rgba(0,0,0,.14)]' : 'text-ink-400 hover:text-ink-100',
              )}
            >
              {o.icon && <o.icon size={15} />}
              {o.label}
              {o.badge !== undefined && <span className="rounded-full bg-ink-700 px-1.5 text-[11px] font-medium text-ink-400">{o.badge}</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function Segmented<T extends string | number>({
  value, onChange, options,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string }[]
}) {
  return (
    <div className="inline-flex flex-wrap gap-0.5 rounded-full bg-ink-700/70 p-0.5">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            'rounded-full px-3.5 py-1.5 text-[14px] transition',
            o.value === value ? 'bg-white font-medium text-ink-100 shadow-[0_1px_3px_rgba(0,0,0,.14)]' : 'text-ink-400 hover:text-ink-100',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Chip({ active, onClick, children }: { active?: boolean; onClick?: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'rounded-full px-4 py-2 text-[14px] transition',
        active ? 'bg-ink-100 font-medium text-white' : 'bg-ink-800 text-ink-200 hover:bg-ink-700',
      )}
    >
      {children}
    </button>
  )
}

/** สวิตช์แบบ iOS (เขียวเมื่อเปิด) */
export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5">
      <div className="min-w-0">
        <div className="text-[15px] text-ink-100">{label}</div>
        {hint && <div className="mt-0.5 text-[13px] leading-snug text-ink-400">{hint}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cn('relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-200', checked ? 'bg-[#34c759]' : 'bg-ink-600')}
      >
        <span className={cn('absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_2px_4px_rgba(0,0,0,.25)] transition-all duration-200', checked ? 'left-[22px]' : 'left-[2px]')} />
      </button>
    </div>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
    </div>
  )
}

/* ───────── ตัวเลขสรุป / ว่างเปล่า ───────── */

/** ตัวเลขใหญ่แบบสไลด์พรีเซนต์ของ Apple ในทายเดียว */
export function StatStrip({ items, className }: { items: { label: string; value: ReactNode; hint?: string; icon?: LucideIcon }[]; className?: string }) {
  return (
    <div className={cn('grid grid-cols-2 gap-px overflow-hidden rounded-tile bg-ink-700 sm:grid-cols-4', className)}>
      {items.map((it) => (
        <div key={it.label} className="bg-ink-800 px-6 py-6 sm:py-8">
          <div className="text-[40px] font-semibold leading-none tracking-[-0.01em] text-ink-100 sm:text-[48px]">{it.value}</div>
          <div className="mt-2 text-[14px] text-ink-400">{it.label}</div>
          {it.hint && <div className="truncate text-[12px] text-ink-500">{it.hint}</div>}
        </div>
      ))}
    </div>
  )
}

export function Stat({ label, value, hint }: { label: string; value: string; hint?: string; icon?: LucideIcon }) {
  return (
    <Card className="p-6">
      <div className="text-[14px] text-ink-400">{label}</div>
      <div className="mt-2 text-[40px] font-semibold leading-none tracking-[-0.01em] text-ink-100">{value}</div>
      {hint && <div className="mt-2 text-[13px] text-ink-400">{hint}</div>}
    </Card>
  )
}

export function EmptyState({ icon: Icon, title, hint, action }: { icon?: LucideIcon; title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-tile bg-ink-800 px-6 py-14 text-center">
      {Icon && <span className="mb-2 grid h-14 w-14 place-items-center rounded-full bg-white text-ink-400"><Icon size={24} strokeWidth={1.6} /></span>}
      <div className="text-[21px] font-semibold text-ink-100">{title}</div>
      {hint && <p className="max-w-sm text-[15px] leading-relaxed text-ink-400">{hint}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

export function SectionTitle({ title, hint }: { title: string; hint?: string; step?: number }) {
  return (
    <div>
      <h2 className="text-[21px] font-semibold text-ink-100">{title}</h2>
      {hint && <p className="text-[14px] text-ink-400">{hint}</p>}
    </div>
  )
}
