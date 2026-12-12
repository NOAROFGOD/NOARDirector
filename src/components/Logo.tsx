export default function Logo({ size = 32 }: { size?: number }) {
  return (
    <span className="inline-flex select-none items-center gap-2.5">
      <img src="/favicon.svg" width={size} height={size} alt="" />
      <span className="font-display leading-none tracking-tight text-ink-100" style={{ fontSize: size * 0.62 }}>
        <b className="font-extrabold">NOAR</b> <span className="font-medium text-gold-500">tool</span>
      </span>
    </span>
  )
}
