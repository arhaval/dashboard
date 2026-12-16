import { cn } from '@/lib/utils';

/**
 * Noktalı ölçek: kırmızıdan yeşile, `pct` kadarı yanar; ucunda durum etiketi.
 * Tek bakışta "ne kadar yol alındı" sorusunu yanıtlar.
 */
export function DotMeter({ pct, label, className }: { pct: number; label?: string; className?: string }) {
  const width = Math.max(0, Math.min(100, Math.round(pct)));
  return (
    <div className={cn('relative', className)} role="img" aria-label={`%${width}${label ? `, ${label}` : ''}`}>
      <div className="dot-meter" style={{ '--pct': `${width}%` } as React.CSSProperties} />
      {label && (
        <span className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-white/15 bg-[#1B1E20] px-2 py-px text-[11px] text-[var(--color-text-primary)]"
          style={{ left: `${Math.max(14, Math.min(86, width))}%` }}>
          {label}
        </span>
      )}
    </div>
  );
}
