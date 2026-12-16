/** Halka ölçek: ortada büyük değer, altında soluk etiket. */
export function Ring({ pct, value, label, color = 'var(--color-accent)', size = 168 }: {
  pct: number; value: string; label: string; color?: string; size?: number;
}) {
  const r = 44;
  const c = 2 * Math.PI * r;
  const on = (Math.max(0, Math.min(100, pct)) / 100) * c;
  return (
    <div className="relative" style={{ width: size, height: size }} role="img" aria-label={`${label}: ${value}`}>
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="7" stroke="var(--color-bg-tertiary)" />
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="7" stroke={color} strokeDasharray={`${on} ${c}`} />
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[34px] leading-none tabular-nums text-[var(--color-text-primary)]">{value}</span>
        <span className="mt-1.5 text-xs text-[var(--color-text-muted)]">{label}</span>
      </span>
    </div>
  );
}
