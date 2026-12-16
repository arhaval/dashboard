/**
 * Dashboard görsel parçaları — yayıncı, admin ve diğer roller
 * aynı parçaları kullanır: WorkloadStrip · CapacityCard · BarsChart
 */

import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { BarPlot } from '@/components/charts/bar-plot';
import { InfoHint } from '@/components/ui/info-hint';

/** İnce çapraz tarama — iz/boş alan dokusu */
const HATCH = 'var(--hatch)';

const CARD = 'surface-card';

export function shortTL(n: number): string {
  if (Math.abs(n) >= 1000) return `₺${(n / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} bin`;
  return `₺${Math.round(n).toLocaleString('tr-TR')}`;
}

/** Kart başlığı (soluk) + sağda dönem */
function Head({ title, subtitle, chip }: { title: string; subtitle?: string; chip?: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <h3 className="min-w-0 truncate text-sm text-[var(--color-text-secondary)]">{title}{chip && ` · ${chip.toLocaleLowerCase('tr-TR')}`}</h3>
      {subtitle && <InfoHint text={subtitle} />}
    </div>
  );
}

/* ── Bölüm başlığı: başlık · soluk bilgi, sağda "Tümü ›" ── */

export function SectionHead({ title, chip, action, children }: {
  title: string; chip?: string; action?: { label: string; href: string }; children?: React.ReactNode;
}) {
  return (
    <div className="mb-3 flex min-h-8 flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <h2 className="text-[17px] text-[var(--color-text-primary)]">
        {title}
        {chip && <span className="ml-2 text-[13px] text-[var(--color-text-muted)]">· {chip}</span>}
      </h2>
      {action && (
        <Link href={action.href} className="flex flex-shrink-0 items-center gap-1.5 text-sm text-[var(--color-text-primary)] hover:underline">
          {action.label} <ChevronRight className="h-4 w-4" />
        </Link>
      )}
      {children}
    </div>
  );
}

/* ── Halkalı iş yükü şeridi ───────────────────────────────────── */

export interface WorkloadItem { label: string; count: number; color: string; sub: string; avatars?: string[] }

export function WorkloadStrip({
  title = 'İş yükü', openLabel, items,
}: { title?: string; openLabel: string; items: WorkloadItem[] }) {
  const total = Math.max(items.reduce((s, i) => s + i.count, 0), 1);
  const C = 2 * Math.PI * 14;
  return (
    <section>
      <SectionHead title={title} chip={openLabel} />
      {/* gap-px + kenar rengi zemin = her kolon sayısında 1px iç ayraç */}
      <div className={`grid gap-px overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-border)] ${items.length === 3 ? 'sm:grid-cols-3' : items.length === 5 ? 'lg:grid-cols-5' : 'sm:grid-cols-2 2xl:grid-cols-4'}`}>
        {items.map((it) => (
          <div key={it.label} className="flex items-center gap-3 bg-[var(--color-bg-secondary)] bg-[image:var(--surface-card)] px-4 py-3">
            <div className="relative h-9 w-9 flex-shrink-0">
              <svg viewBox="0 0 36 36" className="h-9 w-9 -rotate-90">
                <circle cx="18" cy="18" r="14" fill="none" strokeWidth="3" style={{ stroke: 'var(--color-bg-tertiary)' }} />
                <circle cx="18" cy="18" r="14" fill="none" strokeWidth="3" strokeLinecap="round"
                  strokeDasharray={`${(it.count / total) * C} ${C}`} style={{ stroke: it.color }} />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-xs font-semibold tabular-nums text-[var(--color-text-primary)]">
                {it.count}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-[var(--color-text-primary)]">{it.label}</p>
              <p className="truncate text-xs text-[var(--color-text-muted)]">{it.sub}</p>
            </div>
            {it.avatars && it.avatars.length > 0 && (
              <div className="flex flex-shrink-0 -space-x-1.5">
                {it.avatars.slice(0, 2).map((a, i) => (
                  <span key={`${a}-${i}`} className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-[var(--color-bg-secondary)] bg-[var(--color-bg-tertiary)] text-[11px] font-semibold text-[var(--color-text-secondary)]">
                    {a}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

/* ── Kapasite kartı (dikey çizgili segmentler + alt bar) ───────── */

export interface CapacitySegment { label: string; amount: number; color: string; hatched?: boolean }

export function CapacityCard({
  title, subtitle, chip, total, totalLabel, segments, format = shortTL,
}: {
  title: string; subtitle: string; chip: string;
  total: number; totalLabel: string; segments: CapacitySegment[];
  /** Tutar biçimi — varsayılan kısa TL ("₺4,5 bin"); adet için String verin */
  format?: (n: number) => string;
}) {
  const sum = segments.reduce((s, x) => s + Math.max(x.amount, 0), 0);
  return (
    <div className={`${CARD} flex flex-col p-5`}>
      <Head title={title} subtitle={subtitle} chip={chip} />
      <p className="mt-5 flex items-baseline gap-2">
        <span className="text-[32px] leading-none tabular-nums text-[var(--color-text-primary)]">{format(total)}</span>
        <span className="text-sm text-[var(--color-text-muted)]">{totalLabel}</span>
      </p>
      <div className="mt-6 flex h-32 gap-1.5">
        {segments.map((s) => {
          const pct = sum > 0 ? Math.round((Math.max(s.amount, 0) / sum) * 100) : 0;
          return (
            <div key={s.label} className="flex min-w-[76px] flex-col" style={{ flexGrow: sum > 0 ? Math.max(pct, 1) : 1, flexBasis: 0 }}>
              <div className="flex items-baseline gap-1.5 pl-2">
                <span className="text-sm font-semibold tabular-nums text-[var(--color-text-primary)]">{pct}%</span>
                <span className="truncate text-[11px] tabular-nums text-[var(--color-text-muted)]">{format(s.amount)}</span>
              </div>
              <div className="mt-1.5 flex-1 border-l border-[var(--color-border-hover)]" />
              <div className="h-2.5 rounded-full"
                style={s.hatched ? { backgroundImage: HATCH, backgroundColor: 'var(--color-bg-tertiary)' } : { backgroundColor: s.color }} />
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-[var(--color-text-secondary)]">
        {segments.map((s) => (
          <span key={s.label} className="flex items-center gap-1.5">
            <i className="h-2 w-2 rounded-full" style={{ background: s.hatched ? 'var(--color-text-secondary)' : s.color }} />
            {s.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ── Sütun grafik: taralı sütunlar, yalnız öne çıkan dolu ve renkli ── */

export function BarsChart({
  title, subtitle, chip, data, highlightIndex, callout, avgPrefix = 'Ort.', emptyText = 'Henüz veri yok', format = String,
}: {
  title: string; subtitle: string; chip: string;
  data: { label: string; value: number }[];
  /** Öne çıkan sütun. Varsayılan: son sütun. */
  highlightIndex?: number;
  /** Öne çıkan sütunun balonunda değerin önüne yazılır (ör. "Lider"). */
  callout?: string | null;
  avgPrefix?: string;
  emptyText?: string;
  /** Değer biçimi — varsayılan sade sayı */
  format?: (n: number) => string;
}) {
  const hi = highlightIndex ?? data.length - 1;
  const active = data.filter((d) => d.value > 0);
  const avg = active.length ? active.reduce((s, d) => s + d.value, 0) / active.length : 0;
  return (
    <div className={`${CARD} flex flex-col p-5`}>
      <Head title={title} subtitle={subtitle} chip={chip} />
      {data.length === 0 ? (
        <p className="flex flex-1 items-center justify-center py-16 text-sm text-[var(--color-text-muted)]">{emptyText}</p>
      ) : (
        <BarPlot className="mt-6 h-[220px]" data={data} highlightIndex={hi} format={format} calloutPrefix={callout}
            average={avg} averageLabel={`${avgPrefix} ${format === String ? avg.toLocaleString('tr-TR', { maximumFractionDigits: 1 }) : format(avg)}`} />
      )}
    </div>
  );
}
