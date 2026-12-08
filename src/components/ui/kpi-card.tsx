import Link from 'next/link';
import { cn } from '@/lib/utils';
import { Sparkline, type SparkTone } from '@/components/ui/sparkline';
import { Trend, directionOf, isGood } from '@/components/ui/trend';

/**
 * Bir rakamın tam hâli: etiket, değer, değişim ve seyir.
 *
 * Dördü birlikte durunca sayı bilgiye dönüşüyor — "12 içerik" değil,
 * "12 içerik, geçen aya göre %29 düşük, altı aydır inişte". Panelde bugüne
 * kadar yalnızca ilki vardı.
 *
 * Eğrinin rengi değişimin iyi/kötü oluşundan geliyor, yönünden değil:
 * giderin artışı yeşil görünmemeli.
 */
export function KpiCard({
  label,
  value,
  change,
  series,
  hint,
  goodWhen = 'up',
  href,
  id,
  className,
}: {
  label: string;
  /** Biçimlenmiş değer — para, sayı, yüzde. */
  value: string;
  /** Yüzde değişim; önceki dönem yoksa null. */
  change: number | null;
  /** Mini grafiğin noktaları, eskiden yeniye. */
  series: number[];
  hint?: string;
  goodWhen?: 'up' | 'down';
  href?: string;
  /** Degrade kimliği — sayfada benzersiz olmalı. */
  id: string;
  className?: string;
}) {
  const good = isGood(directionOf(change), goodWhen);
  const tone: SparkTone = good === null ? 'muted' : good ? 'success' : 'error';

  const icerik = (
    <>
      <div style={{ padding: '16px 18px 0' }}>
        <p className="truncate text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
          {label}
        </p>
        <div className="mt-2.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <span className="text-mono text-[26px] font-semibold leading-none tabular-nums text-[var(--color-text-primary)]">
            {value}
          </span>
          <Trend change={change} goodWhen={goodWhen} />
        </div>
        {hint && (
          <p className="mt-2 truncate text-xs text-[var(--color-text-muted)]">{hint}</p>
        )}
      </div>
      {/* Grafik kartın dibine yapışır: kenarlardan taşsın, kutu içinde kutu olmasın. */}
      <div className="mt-3">
        <Sparkline data={series} tone={tone} id={id} />
      </div>
    </>
  );

  const taban = cn(
    'block overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)]',
    href && 'transition-colors hover:border-[var(--color-border-hover)]',
    className
  );

  return href ? (
    <Link href={href} className={taban}>{icerik}</Link>
  ) : (
    <div className={taban}>{icerik}</div>
  );
}
