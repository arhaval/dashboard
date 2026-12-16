/**
 * Alacak / borç kartı: büyük sayı aradaki fark, altında iki kalem ve işlerin
 * ödeme durumu. Ayrıntısı Finans sayfasındadır.
 */

import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { InfoHint } from '@/components/ui/info-hint';
import { formatCurrency } from '@/lib/utils';

export interface BalanceLine { label: string; count: number; color: string }

export function BalancePanel({ receivable, payable, lines }: { receivable: number; payable: number; lines: BalanceLine[] }) {
  const net = receivable - payable;
  return (
    <Link href="/finance" className="surface-card flex flex-col p-4 transition-colors hover:border-[var(--color-border-hover)]">
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-sm text-[var(--color-text-secondary)]">Alacak − borç · şu an</h2>
        <InfoHint text="Sponsor ve müşterilerden gelecek para eksi ekibe ödenecek para" />
      </div>
      <p className="mt-3 flex flex-wrap items-center gap-2.5">
        <span className="text-[34px] leading-none tabular-nums text-[var(--color-text-primary)]">{formatCurrency(net)}</span>
        <Badge tone={net >= 0 ? 'success' : 'error'}>{net >= 0 ? 'Artıda' : 'Ekside'}</Badge>
      </p>
      <div className="mt-5 grid grid-cols-2 gap-4 border-t border-[var(--color-border)] pt-4">
        {[{ label: 'Alacağımız', value: receivable }, { label: 'Borcumuz', value: payable }].map((x) => (
          <div key={x.label} className="min-w-0">
            <p className="text-xs text-[var(--color-text-muted)]">{x.label}</p>
            <p className="mt-1.5 truncate text-xl leading-none tabular-nums text-[var(--color-text-primary)]">{formatCurrency(x.value)}</p>
          </div>
        ))}
      </div>
      <ul className="mt-5 space-y-3.5 border-t border-[var(--color-border)] pt-5">
        {lines.map((l) => (
          <li key={l.label} className="flex items-center gap-2.5 text-sm text-[var(--color-text-secondary)]">
            <i className="h-2.5 w-2.5 rounded-[3px]" style={{ background: l.color }} aria-hidden />
            <span className="tabular-nums text-[var(--color-text-primary)]">{l.count}</span>
            <span aria-hidden className="text-[var(--color-text-muted)]">·</span> {l.label}
          </li>
        ))}
      </ul>
    </Link>
  );
}
