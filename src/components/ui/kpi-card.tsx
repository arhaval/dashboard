import Link from 'next/link';
import { cn } from '@/lib/utils';
import { Sparkline, type SparkTone } from '@/components/ui/sparkline';
import { DotMeter } from '@/components/ui/dot-meter';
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
  featured,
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
  /** Sıranın öne çıkan kartı: köşeden ışık + noktalı ölçek (yalnız bir karta). */
  featured?: { pct: number; label: string };
  className?: string;
}) {
  const good = isGood(directionOf(change), goodWhen);
  const tone: SparkTone = good === null ? 'muted' : good ? 'success' : 'error';

  const icerik = (
    <>
      <div className="px-5 pt-4">
        <p className="truncate text-[13px] text-[var(--color-text-muted)]">
          {label}
        </p>
        <div className="mt-2.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <span className={cn('leading-none tabular-nums text-[var(--color-text-primary)]', featured ? 'text-[32px]' : 'text-[28px]')}>
            {value}
          </span>
          {!featured && <Trend change={change} goodWhen={goodWhen} />}
        </div>
        {hint && (
          <p className="mt-2 truncate text-xs text-[var(--color-text-muted)]">{hint}</p>
        )}
      </div>
      {featured ? <DotMeter {...featured} className="mx-5 mb-5 mt-5" /> : (
        // Grafik kartın dibine yapışır: kenarlardan taşsın, kutu içinde kutu olmasın.
        <div className="mt-3"><Sparkline data={series} tone={tone} id={id} /></div>
      )}
    </>
  );

  const taban = cn(
    'surface-card block overflow-hidden',
    featured && 'surface-glow',
    href && 'transition-colors hover:border-[var(--color-border-hover)]',
    className
  );

  const ton = !featured ? undefined : featured.pct < 40 ? 'error' : featured.pct < 75 ? 'warning' : undefined;

  return href ? (
    <Link href={href} className={taban} data-tone={ton}>{icerik}</Link>
  ) : (
    <div className={taban} data-tone={ton}>{icerik}</div>
  );
}
