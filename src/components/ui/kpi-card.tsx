import Link from 'next/link';
import { cn } from '@/lib/utils';
import { DotMeter } from '@/components/ui/dot-meter';
import { InfoHint } from '@/components/ui/info-hint';
import { Trend } from '@/components/ui/trend';

/**
 * Rakam şeridinin kartı: soluk etiket + bilgi işareti, altında değer, en altta
 * değişim ve neye göre olduğu. `featured` kartta değişimin yerini noktalı ölçek
 * alır ve köşeden ışık yayılır (sayfada tek kart).
 */
export function KpiCard({ label, info, value, change, delta, hint, emptyHint = 'geçen ay kayıt yok', goodWhen = 'up', href, featured, className }: {
  label: string;
  /** Sayının nasıl hesaplandığı — bilgi işaretinin üzerine gelince okunur. */
  info: string;
  /** Biçimlenmiş değer — para, sayı, yüzde. */
  value: string;
  /** Yüzde değişim; önceki dönem yoksa null. */
  change?: number | null;
  /** Yüzde dışında bir değişim (tutar, adet): hazır `DeltaMark`. */
  delta?: React.ReactNode;
  hint?: React.ReactNode;
  /** Önceki dönem yoksa ipucunun yerine yazılır. */
  emptyHint?: string;
  goodWhen?: 'up' | 'down';
  href?: string;
  featured?: { pct: number; label: string };
  className?: string;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="truncate text-sm text-[var(--color-text-secondary)]">{label}</p>
        <InfoHint text={info} />
      </div>
      {featured ? (
        <>
          <p className="mt-3 flex items-baseline gap-2.5">
            <span className="text-[34px] leading-none tabular-nums text-[var(--color-text-primary)]">{value}</span>
            <span className="truncate text-xs text-[var(--color-text-muted)]">{hint}</span>
          </p>
          <div className="mt-auto pt-4"><DotMeter {...featured} /></div>
        </>
      ) : (
        <>
          <p className="mt-auto truncate pt-5 text-[22px] leading-none sm:text-[26px] tabular-nums text-[var(--color-text-primary)]">{value}</p>
          <p className="mt-2.5 flex items-center gap-1.5 text-xs text-[var(--color-text-muted)]">
            {delta}
            {change != null && <Trend change={change} goodWhen={goodWhen} />}
            <span className="truncate">{change === null ? emptyHint : hint}</span>
          </p>
        </>
      )}
    </>
  );

  const tone = !featured ? undefined : featured.pct < 40 ? 'error' : featured.pct < 75 ? 'warning' : undefined;
  const cls = cn('surface-card flex min-h-[124px] flex-col p-4', featured && 'surface-glow',
    href && 'transition-colors hover:border-[var(--color-border-hover)]', className);

  return href
    ? <Link href={href} className={cls} data-tone={tone}>{body}</Link>
    : <div className={cls} data-tone={tone}>{body}</div>;
}
