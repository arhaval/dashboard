/**
 * Kâr / Zarar — seçili ayın geliri, gideri, neti; önceki ayla fark ve yıl
 * başından beri toplam. Altında aylık grafik ile gelir / gider kırılımı.
 * Rakamların tek kaynağı: financeOverviewService.getPnl (transactions defteri).
 */

import { IncomePanel } from '@/components/dashboard/income-panel';
import type { FinancePoint } from '@/components/dashboard/kpi-row';
import { InfoHint } from '@/components/ui/info-hint';
import { KpiCard } from '@/components/ui/kpi-card';
import { TickMeter, type TickTone } from '@/components/ui/tick-meter';
import { pctChange } from '@/components/ui/trend';
import { formatCurrency } from '@/lib/utils';
import type { PnlSummary, CategoryAmount } from '@/services/finance-overview.service';

const KIYAS = 'geçen aya göre';

function Breakdown({ title, info, rows, total, tone }: { title: string; info: string; rows: CategoryAmount[]; total: number; tone: TickTone }) {
  return (
    <section className="surface-card flex flex-1 flex-col p-4">
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-sm text-[var(--color-text-secondary)]">{title}</h2>
        <InfoHint text={info} />
      </div>
      {rows.length === 0 ? (
        <p className="flex flex-1 items-center justify-center py-6 text-sm text-[var(--color-text-muted)]">Bu ay kayıt yok</p>
      ) : (
        <ul className="mt-4 space-y-3.5">
          {rows.map((r) => {
            const pct = total > 0 ? Math.round((r.amount / total) * 100) : 0;
            return (
              <li key={r.category}>
                <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate text-[var(--color-text-secondary)]">{r.category}</span>
                  <span className="flex-shrink-0 tabular-nums text-[var(--color-text-primary)]">
                    {formatCurrency(r.amount)}
                    <span className="ml-1.5 text-xs text-[var(--color-text-muted)]">%{pct}</span>
                  </span>
                </div>
                <TickMeter pct={pct} tone={tone} label={r.category} />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function PnlSection({ pnl, trend }: { pnl: PnlSummary; trend: FinancePoint[] }) {
  const { current, previous, ytd } = pnl;
  const year = pnl.month.slice(0, 4);

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <KpiCard label="Gelir" info="Seçili ayda deftere girilen gelirler" value={formatCurrency(current.income)}
          change={pctChange(current.income, previous.income)} hint={KIYAS} />
        <KpiCard label="Gider" info="Seçili ayda deftere girilen giderler" value={formatCurrency(current.expense)}
          change={pctChange(current.expense, previous.expense)} hint={KIYAS} goodWhen="down" />
        <KpiCard label={current.net >= 0 ? 'Net kâr' : 'Net zarar'} info="Seçili ayın geliri eksi gideri" value={formatCurrency(current.net)}
          change={pctChange(current.net, previous.net)} hint={KIYAS} />
        <KpiCard label={`${year} toplam net`} info={`${year} başından beri gelir ${formatCurrency(ytd.income)}, gider ${formatCurrency(ytd.expense)}`}
          value={formatCurrency(ytd.net)} hint={ytd.net > 0 ? 'Yıl kârda' : ytd.net < 0 ? 'Yıl zararda' : 'Yıl başından beri'} />
      </div>
      <div className="grid gap-2 lg:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
        <IncomePanel trend={trend} withExpense />
        <div className="flex flex-col gap-2">
          <Breakdown title="Gelir nereden geldi" info="Seçili ayın geliri, kategori kategori" rows={pnl.incomeByCategory} total={current.income} tone="success" />
          <Breakdown title="Gider nereye gitti" info="Seçili ayın gideri, kategori kategori" rows={pnl.expenseByCategory} total={current.expense} tone="error" />
        </div>
      </div>
    </div>
  );
}
