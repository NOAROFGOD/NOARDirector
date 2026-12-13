export default function Logo({ size = 32, tone = 'light', text = true }: { size?: number; tone?: 'light' | 'dark'; text?: boolean }) {
  return (
    <span className="inline-flex select-none items-center gap-2">
      <img src="/favicon.svg" width={size} height={size} alt="" />
      {text && (
        <span className={tone === 'dark' ? 'text-ink-800' : 'text-ink-100'} style={{ fontSize: size * 0.56, lineHeight: 1, fontWeight: 600, letterSpacing: '-0.01em' }}>
          NOAR
        </span>
      )}
    </span>
  )
}
