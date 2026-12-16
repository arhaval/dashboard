'use client';

/**
 * Gelir kartı: son 12 ay sütun sütun. Üstteki büyük sayı seçili ayı gösterir;
 * başta kaydı olan son ay seçilidir, sütunun üzerine gelince o aya geçer.
 * `withExpense` verilirse Gelir / Gider arasında geçilir (Finans).
 */

import * as React from 'react';
import { BarPlot } from '@/components/charts/bar-plot';
import { InfoHint } from '@/components/ui/info-hint';
import { SegmentedControl } from '@/components/ui/tabs';
import { Trend, pctChange } from '@/components/ui/trend';
import { formatCurrency } from '@/lib/utils';
import type { FinancePoint } from './kpi-row';
import { shortTL } from './widgets';

/** Eksen etiketi: "₺20 bin" yerine "20B" — dar sütuna sığar. */
const axis = (n: number) => (n >= 1000 ? `₺${(n / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}B` : `₺${Math.round(n)}`);

type Side = 'income' | 'expense';
const SIDE_LABEL: Record<Side, string> = { income: 'Gelir', expense: 'Gider' };

export function IncomePanel({ trend, withExpense = false }: { trend: FinancePoint[]; withExpense?: boolean }) {
  const [side, setSide] = React.useState<Side>('income');
  const lastWithData = trend.reduce((found, p, i) => (p.income > 0 || (withExpense && p.expense > 0) ? i : found), Math.max(trend.length - 1, 0));
  const [selected, setSelected] = React.useState(lastWithData);
  const point = trend[selected] ?? trend[trend.length - 1];
  const prev = trend[selected - 1];

  return (
    <section className="surface-card flex flex-col p-4">
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-sm text-[var(--color-text-secondary)]">{SIDE_LABEL[side]} · aylık</h2>
        <div className="flex items-center gap-3">
          {withExpense && (
            <SegmentedControl items={(Object.keys(SIDE_LABEL) as Side[]).map((k) => ({ key: k, label: SIDE_LABEL[k], active: k === side, onClick: () => setSide(k) }))} />
          )}
          <InfoHint text="Deftere girilen tutarlar, ay ay. Sütunun üzerine gelince o ayın rakamı görünür." />
        </div>
      </div>
      {!point ? (
        <p className="flex flex-1 items-center justify-center py-16 text-sm text-[var(--color-text-muted)]">Henüz gelir kaydı yok</p>
      ) : (
        <>
          <p className="mt-3 flex flex-wrap items-baseline gap-x-2.5 gap-y-1 text-xs text-[var(--color-text-muted)]">
            <span className="text-[34px] leading-none tabular-nums text-[var(--color-text-primary)]">{formatCurrency(point[side])}</span>
            {prev && prev[side] > 0 && <Trend change={pctChange(point[side], prev[side])} goodWhen={side === 'income' ? 'up' : 'down'} className="self-center" />}
            <span>{point.label}</span>
            <span aria-hidden>·</span>
            <span className={point.net >= 0 ? 'text-[var(--color-success)]' : 'text-[var(--color-error)]'}>net {formatCurrency(point.net)}</span>
          </p>
          <BarPlot className="mt-6 h-[220px]" data={trend.map((p) => ({ label: p.label.split(' ')[0], value: p[side] }))}
            highlightIndex={selected} onSelect={setSelected} format={shortTL} axisFormat={axis} />
        </>
      )}
    </section>
  );
}
