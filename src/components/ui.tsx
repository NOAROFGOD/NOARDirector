import type { ButtonHTMLAttributes, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

export const cn = (...v: (string | false | null | undefined)[]) => v.filter(Boolean).join(' ')

export function Card({
  children,
  className,
  onClick,
}: {
  children: ReactNode
  className?: string
  onClick?: () => void
}) {
  return (
    <div
      onClick={onClick}
      className={cn(
        'rounded-xl border border-ink-700 bg-white shadow-card',
        onClick && 'cursor-pointer transition hover:border-ink-600 hover:shadow-md',
        className,
      )}
    >
      {children}
    </div>
  )
}

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger'

export function Button({
  variant = 'secondary',
  size = 'md',
  icon: Icon,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: BtnVariant
  size?: 'sm' | 'md'
  icon?: LucideIcon
}) {
  const styles: Record<BtnVariant, string> = {
    primary: 'bg-gold-500 text-white font-semibold shadow-sm hover:bg-gold-600',
    secondary: 'border border-ink-600 bg-white text-ink-200 font-medium shadow-sm hover:bg-ink-850 hover:text-ink-100',
    ghost: 'text-ink-300 font-medium hover:bg-ink-800 hover:text-ink-100',
    danger: 'border border-red-200 bg-white text-red-600 font-medium hover:bg-red-50',
  }
  return (
    <button
      {...rest}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-lg text-sm transition active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-50',
        size === 'sm' ? 'px-3 py-1.5' : 'px-4 py-2.5',
        styles[variant],
        className,
      )}
    >
      {Icon && <Icon size={size === 'sm' ? 14 : 16} />}
      {children}
    </button>
  )
}

const tones = {
  gold: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  iris: 'bg-violet-50 text-violet-700 border-violet-200',
  green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  gray: 'bg-ink-800 text-ink-300 border-ink-700',
}

export function Badge({ tone = 'gray', children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium',
        tones[tone],
      )}
    >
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
  const bar =
    tone === 'green'
      ? 'from-emerald-300 to-emerald-500'
      : tone === 'red'
        ? 'from-red-400 to-red-600'
        : 'from-gold-300 to-gold-500'
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink-700">
      <div
        className={cn('h-full rounded-full bg-gradient-to-r transition-all duration-500', bar)}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  )
}

export function PageHeader({
  title,
  subtitle,
  actions,
  icon: Icon,
  eyebrow,
}: {
  title: string
  subtitle?: string
  actions?: ReactNode
  icon?: LucideIcon
  eyebrow?: string
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        {(eyebrow || Icon) && (
          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-gold-500">
            {Icon && <Icon size={14} />}
            {eyebrow}
          </div>
        )}
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink-100 sm:text-[28px]">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-400">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

/** การ์ดมีหัวข้อ (ขั้นตอน/คำอธิบาย/ปุ่มมุมขวา) ใช้เป็นบล็อกหลักของทุกหน้า */
export function Panel({
  title,
  hint,
  step,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: string
  hint?: string
  step?: number
  action?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
}) {
  return (
    <section className={cn('rounded-2xl border border-ink-700 bg-white shadow-card', className)}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-ink-700 px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            {step !== undefined && (
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-gold-500 text-xs font-semibold text-white">{step}</span>
            )}
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-ink-100">{title}</h2>
              {hint && <p className="truncate text-xs text-ink-400">{hint}</p>}
            </div>
          </div>
          {action}
        </header>
      )}
      <div className={bodyClassName ?? 'p-5'}>{children}</div>
    </section>
  )
}

/** แท็บขีดเส้นใต้ */
export function Tabs<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string; icon?: LucideIcon; badge?: string | number }[]
  className?: string
}) {
  return (
    <div role="tablist" className={cn('flex gap-1 overflow-x-auto border-b border-ink-700', className)}>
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
              '-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm transition',
              on ? 'border-gold-500 font-semibold text-gold-500' : 'border-transparent text-ink-400 hover:text-ink-100',
            )}
          >
            {o.icon && <o.icon size={16} />}
            {o.label}
            {o.badge !== undefined && (
              <span className={cn('rounded-full px-1.5 py-0.5 text-[10px] font-semibold', on ? 'bg-gold-400/10 text-gold-500' : 'bg-ink-800 text-ink-400')}>{o.badge}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/** แถบตัวเลขสรุป คั่นด้วยเส้นในการ์ดเดียว */
export function StatStrip({ items, className }: { items: { label: string; value: ReactNode; hint?: string; icon?: LucideIcon }[]; className?: string }) {
  return (
    <div className={cn('grid grid-cols-2 divide-ink-700 overflow-hidden rounded-2xl border border-ink-700 bg-white shadow-card sm:grid-cols-4 sm:divide-x', className)}>
      {items.map((it, i) => (
        <div key={it.label} className={cn('flex items-center gap-3 p-4', i > 1 && 'border-t border-ink-700 sm:border-t-0', i % 2 === 1 && 'border-l border-ink-700 sm:border-l-0')}>
          {it.icon && <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-gold-400/10 text-gold-500"><it.icon size={17} /></span>}
          <div className="min-w-0">
            <div className="text-xs text-ink-400">{it.label}</div>
            <div className="font-display text-2xl font-bold leading-tight text-ink-100">{it.value}</div>
            {it.hint && <div className="truncate text-[11px] text-ink-400">{it.hint}</div>}
          </div>
        </div>
      ))}
    </div>
  )
}

export function EmptyState({ icon: Icon, title, hint, action }: { icon?: LucideIcon; title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-ink-600 bg-white/60 px-6 py-12 text-center">
      {Icon && <span className="mb-1 grid h-12 w-12 place-items-center rounded-2xl bg-ink-800 text-ink-400"><Icon size={22} /></span>}
      <div className="text-sm font-semibold text-ink-100">{title}</div>
      {hint && <p className="max-w-sm text-xs leading-relaxed text-ink-400">{hint}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

export function SectionTitle({ title, hint, step }: { title: string; hint?: string; step?: number }) {
  return (
    <div className="flex items-start gap-3">
      {step !== undefined && <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-gold-500 text-xs font-semibold text-white">{step}</span>}
      <div>
        <h2 className="font-semibold text-ink-100">{title}</h2>
        {hint && <p className="text-xs text-ink-400">{hint}</p>}
      </div>
    </div>
  )
}

export function Stat({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string
  value: string
  hint?: string
  icon: LucideIcon
}) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <span className="text-sm text-ink-400">{label}</span>
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-gold-400/10 text-gold-500">
          <Icon size={16} />
        </span>
      </div>
      <div className="mt-2 font-display text-3xl font-bold text-ink-100">{value}</div>
      {hint && <div className="mt-1 text-xs text-ink-400">{hint}</div>}
    </Card>
  )
}

export function Segmented<T extends string | number>({
  value,
  onChange,
  options,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string }[]
}) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-lg bg-ink-800 p-1">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn(
            'rounded-lg px-3.5 py-1.5 text-sm transition',
            o.value === value ? 'bg-white font-medium text-ink-100 shadow-sm' : 'text-ink-400 hover:text-ink-100',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  hint?: string
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div>
        <div className="text-sm text-ink-100">{label}</div>
        {hint && <div className="mt-0.5 text-xs text-ink-400">{hint}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative h-6 w-11 shrink-0 rounded-full transition',
          checked ? 'bg-gold-500' : 'bg-ink-600',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all',
            checked ? 'left-[22px]' : 'left-0.5',
          )}
        />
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

export function Chip({
  active,
  onClick,
  children,
}: {
  active?: boolean
  onClick?: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded-full border px-3.5 py-1.5 text-sm transition',
        active
          ? 'border-gold-400 bg-gold-400/10 font-medium text-gold-300'
          : 'border-ink-600 bg-white text-ink-300 hover:border-ink-500 hover:text-ink-100',
      )}
    >
      {children}
    </button>
  )
}

