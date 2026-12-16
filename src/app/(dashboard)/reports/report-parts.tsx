/** Aylık ve haftalık raporun ortak kartları. */

import type { LucideIcon } from 'lucide-react';
import { InfoHint } from '@/components/ui/info-hint';
import { TickMeter, type TickTone } from '@/components/ui/tick-meter';
import { Trend, pctChange } from '@/components/ui/trend';

export function compactNumber(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} Mn`;
  if (n >= 1_000) return `${(n / 1_000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} B`;
  return n.toLocaleString('tr-TR');
}

/** Soluk başlıklı rapor kartı; sağ üstte sayının nereden geldiği. */
export function ReportCard({ title, info, icon: Icon, children, className = '' }: {
  title: string; info: string; icon?: LucideIcon; children: React.ReactNode; className?: string;
}) {
  return (
    <section className={`surface-card flex flex-col p-4 ${className}`}>
      <div className="flex items-start justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
          {Icon && <Icon className="h-4 w-4" />} {title}
        </h2>
        <InfoHint text={info} />
      </div>
      {children}
    </section>
  );
}

export interface PlatformLine {
  label: string;
  value: number;
  /** Önceki ay; verilmezse ya da sıfırsa kıyas gösterilmez. */
  prev?: number;
  unit?: string;
}

/** Platform raporu: büyük sayı + değişim, altında ölçüt satırları. */
export function PlatformReport({ name, icon, headline, headlineLabel, prevHeadline, lines }: {
  name: string; icon: LucideIcon; headline: number; headlineLabel: string; prevHeadline: number; lines: PlatformLine[];
}) {
  return (
    <ReportCard title={name} info={`${name} için bu ay girilen ya da otomatik çekilen rakamlar`} icon={icon}>
      <p className="mt-5 flex items-center gap-2.5">
        <span className="text-[30px] leading-none tabular-nums text-[var(--color-text-primary)]">{compactNumber(headline)}</span>
        {prevHeadline > 0 && <Trend change={pctChange(headline, prevHeadline)} />}
      </p>
      <p className="mt-2 text-xs text-[var(--color-text-muted)]">{headlineLabel}</p>
      <dl className="mt-4 divide-y divide-[var(--color-border)] border-t border-[var(--color-border)]">
        {lines.map((l) => (
          <div key={l.label} className="flex items-center justify-between gap-3 py-2.5 text-sm last:pb-0">
            <dt className="truncate text-[var(--color-text-secondary)]">{l.label}</dt>
            <dd className="flex flex-shrink-0 items-center gap-2.5 tabular-nums text-[var(--color-text-primary)]">
              {l.prev ? <Trend change={pctChange(l.value, l.prev)} /> : null}
              {compactNumber(l.value)}{l.unit}
            </dd>
          </div>
        ))}
      </dl>
    </ReportCard>
  );
}

/** Ölçekli satır: ad, değer ve altında çentikli ölçek. */
export function MeterLine({ label, value, pct, tone }: { label: string; value: string; pct: number; tone: TickTone }) {
  return (
    <li>
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
        <span className="truncate text-[var(--color-text-secondary)]">{label}</span>
        <span className="flex-shrink-0 tabular-nums text-[var(--color-text-primary)]">
          {value} <span className="ml-1 text-xs text-[var(--color-text-muted)]">%{pct}</span>
        </span>
      </div>
      <TickMeter pct={pct} tone={tone} label={label} />
    </li>
  );
}
