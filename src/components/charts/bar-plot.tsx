/**
 * Sütun çizimi: solda değer ekseni, kesikli kılavuz çizgileri, taralı sütunlar.
 * Yalnız öne çıkan sütun dolu ve yeşildir; değeri üstündeki balonda durur.
 * Diğerlerinin balonu üzerine gelince görünür. Başlık ve kart çağırana aittir.
 */

import { cn } from '@/lib/utils';

export interface BarPoint { label: string; value: number }

/** Eksende kaç aralık olur (0 dahil bir fazlası kadar çizgi çizilir). */
const STEPS = 4;

/** Eksenin üst sınırı: 4 eşit ve yuvarlak aralığa bölünebilen ilk değer. */
export function axisTop(max: number): number {
  if (max <= 0) return STEPS;
  const raw = max / STEPS;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * pow).find((n) => n >= raw) ?? 10 * pow;
  return Math.max(1, max <= STEPS ? Math.ceil(step) : step) * STEPS;
}

/** Tek gün diğerlerinin bu kadar katıysa sütunu kesilir. */
const OUTLIER_RATIO = 3;
/** Kesilen sütun çizimin bu kadarını kaplar; üstünde balonuna yer kalır. */
const CLIPPED_PCT = 88;

/**
 * Tek bir aşırı değer kalan sütunları dibe yapıştırıyorsa eksenin göreceği en
 * yüksek değer: ikinci en yüksek sütun. Aşırı değer yoksa null.
 */
export function outlierLimit(values: number[]): number | null {
  const [first = 0, second = 0] = [...values].sort((a, b) => b - a);
  return second > 0 && first > second * OUTLIER_RATIO ? second : null;
}

export function BarPlot({ data, highlightIndex, format = String, axisFormat = format, calloutPrefix, average, averageLabel, onSelect, clipOutlier = false, className }: {
  data: BarPoint[];
  highlightIndex: number;
  format?: (n: number) => string;
  axisFormat?: (n: number) => string;
  /** Öne çıkan sütunun balonunda değerin önüne yazılır ("Lider"). */
  calloutPrefix?: string | null;
  average?: number;
  averageLabel?: string;
  /** Verilirse sütunlar düğme olur; üzerine gelince ya da basınca seçilir. */
  onSelect?: (index: number) => void;
  /** Tek aşırı sütunu keser (üstünde kesik işareti), kalanlar okunur kalır. */
  clipOutlier?: boolean;
  className?: string;
}) {
  // Balon üstte sığsın diye en yüksek sütunun üstünde pay bırakılır.
  const limit = clipOutlier ? outlierLimit(data.map((d) => d.value)) : null;
  const top = axisTop(Math.max(limit ?? Math.max(...data.map((d) => d.value)), average ?? 0) * 1.12);
  const clipped = (v: number) => limit !== null && v > limit;
  const pct = (v: number) => (clipped(v) ? CLIPPED_PCT : (Math.max(v, 0) / top) * 100);

  return (
    <div className={cn('flex gap-3', className)}>
      <div className="relative mb-7 w-fit flex-shrink-0 text-right text-[11px] tabular-nums text-[var(--color-text-muted)]" aria-hidden>
        {/* Görünmez en geniş etiket sütunun enini belirler */}
        <span className="invisible block h-0 whitespace-nowrap">{axisFormat(top)}</span>
        {Array.from({ length: STEPS + 1 }, (_, i) => (
          <span key={i} className="absolute left-0 translate-y-1/2 whitespace-nowrap" style={{ bottom: `${(i / STEPS) * 100}%` }}>{axisFormat((top / STEPS) * i)}</span>
        ))}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="relative flex min-h-0 flex-1 gap-1.5 sm:gap-2.5">
          {Array.from({ length: STEPS + 1 }, (_, i) => (
            <div key={i} className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[var(--color-border)]" style={{ bottom: `${(i / STEPS) * 100}%` }} />
          ))}
          {average !== undefined && average > 0 && (
            <div className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-[var(--color-text-muted)]" style={{ bottom: `${pct(average)}%` }}>
              <span className="absolute right-0 -translate-y-1/2 rounded-full bg-[var(--color-bg-tertiary)] px-2 py-0.5 text-[11px] text-[var(--color-text-secondary)]">{averageLabel}</span>
            </div>
          )}
          {data.map((d, i) => {
            const lead = i === highlightIndex;
            const height = `max(${pct(d.value)}%, ${d.value > 0 ? 10 : 0}px)`;
            const Tag = onSelect ? 'button' : 'div';
            return (
              <Tag key={`${d.label}-${i}`} title={`${d.label}: ${format(d.value)}`}
                {...(onSelect ? { type: 'button' as const, 'aria-label': `${d.label}: ${format(d.value)}`, 'aria-pressed': lead, onClick: () => onSelect(i), onMouseEnter: () => onSelect(i) } : {})}
                className="group relative h-full min-w-0 flex-1">
                <span className={cn('absolute inset-x-0 bottom-0 mx-auto max-w-[72px] rounded-[8px] transition-colors', lead ? 'bg-[var(--color-accent)]' : 'bg-[image:var(--hatch)]')} style={{ height }} />
                {clipped(d.value) && <i className="absolute inset-x-0 top-[34%] z-10 h-1.5 -skew-y-12 bg-[var(--color-bg-secondary)]" aria-hidden />}
                <i className="absolute left-1/2 z-10 h-2 w-2 -translate-x-1/2 translate-y-1/2 rounded-full border-[1.5px] border-white bg-[var(--color-bg-primary)]" style={{ bottom: height }} />
                <span className={cn('pointer-events-none absolute left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full bg-[var(--color-bg-tertiary)] px-2 py-0.5 text-[11px] tabular-nums text-[var(--color-text-primary)]', !lead && 'opacity-0 group-hover:opacity-100')}
                  style={{ bottom: `calc(${height} + 9px)` }}>
                  {lead && calloutPrefix ? `${calloutPrefix} · ` : ''}{format(d.value)}
                </span>
              </Tag>
            );
          })}
        </div>
        <div className="mt-3 flex h-4 gap-1.5 sm:gap-2.5">
          {data.map((d, i) => (
            <span key={`${d.label}-${i}`} className={cn('min-w-0 flex-1 truncate text-center text-[11px] leading-4', i === highlightIndex ? 'text-[var(--color-text-primary)]' : 'text-[var(--color-text-muted)]')}>{d.label}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
