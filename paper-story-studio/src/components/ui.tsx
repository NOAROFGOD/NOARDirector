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
        'rounded-2xl border border-ink-700/80 bg-ink-800/70 shadow-card backdrop-blur',
        onClick && 'cursor-pointer',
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
    primary:
      'bg-gradient-to-b from-gold-300 to-gold-500 text-ink-950 font-semibold shadow-glow hover:brightness-110',
    secondary: 'border border-ink-600 bg-ink-700/60 text-ink-100 hover:bg-ink-600/70',
    ghost: 'text-ink-200 hover:bg-ink-700/60',
    danger: 'border border-red-500/30 bg-red-500/10 text-red-300 hover:bg-red-500/20',
  }
  return (
    <button
      {...rest}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl text-sm transition active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-50',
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
  gold: 'bg-gold-400/10 text-gold-300 border-gold-400/25',
  iris: 'bg-iris-500/10 text-iris-300 border-iris-400/25',
  green: 'bg-emerald-500/10 text-emerald-300 border-emerald-400/25',
  red: 'bg-red-500/10 text-red-300 border-red-400/25',
  gray: 'bg-ink-700/60 text-ink-200 border-ink-600',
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
}: {
  title: string
  subtitle?: string
  actions?: ReactNode
}) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-sm text-ink-300">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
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
        <span className="text-xs text-ink-300">{label}</span>
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-gold-400/10 text-gold-300">
          <Icon size={16} />
        </span>
      </div>
      <div className="mt-3 font-display text-3xl font-semibold text-white">{value}</div>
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
    <div className="inline-flex flex-wrap gap-1 rounded-xl border border-ink-600 bg-ink-850 p-1">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn(
            'rounded-lg px-3.5 py-1.5 text-sm transition',
            o.value === value ? 'bg-ink-600 text-white shadow' : 'text-ink-300 hover:text-white',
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
          checked ? 'bg-gold-400' : 'bg-ink-600',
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
          ? 'border-gold-400/50 bg-gold-400/10 text-gold-300'
          : 'border-ink-600 bg-ink-800/60 text-ink-300 hover:border-ink-500 hover:text-white',
      )}
    >
      {children}
    </button>
  )
}

