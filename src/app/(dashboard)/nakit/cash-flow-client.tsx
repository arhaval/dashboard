'use client';

import { EmptyState } from '@/components/ui/empty-state';
import { useState, useTransition } from 'react';
import { TrendingUp, TrendingDown, Calendar, CheckCircle2, XCircle, Plus, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { AddEntryModal } from './add-entry-modal';
import {
  markIncomeReceivedAction,
  markExpensePaidAction,
  cancelIncomeAction,
  cancelExpenseAction,
} from './actions';
import type { CashFlowSummary, ExpectedIncome, ExpectedExpense, MonthlyPoint } from '@/services/cash-flow.service';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/tabs';
import { KpiCard } from '@/components/ui/kpi-card';
import { PageAction } from '@/components/layout/page-action';

// ── Yardımcılar ───────────────────────────────────────────────────────────────

function relDate(dateStr: string) {
  const days = Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86_400_000);
  if (days < 0)   return { label: `${Math.abs(days)}g gecikti`, color: 'var(--color-error)'   };
  if (days === 0) return { label: 'Bugün',                       color: 'var(--color-warning)'  };
  if (days <= 7)  return { label: `${days}g kaldı`,              color: 'var(--color-warning)'  };
  return          { label: `${days}g kaldı`,                     color: 'var(--color-text-muted)' };
}

const CAT: Record<string, string> = {
  SPONSORLUK: 'Sponsorluk', REKLAM: 'Reklam', TURNUVA: 'Turnuva', DIGER: 'Diğer',
};

// ── Gelir Satırı ──────────────────────────────────────────────────────────────

function IncomeRow({ row }: { row: ExpectedIncome }) {
  const [pending, start] = useTransition();
  const rd = relDate(row.expected_date);

  return (
    <div className="flex items-center gap-4 py-3 border-b group last:border-0 border-[var(--color-border)]"
    >
      <div className="w-16 flex-shrink-0 text-center">
        <div className="text-xs font-semibold text-[var(--color-text-primary)]">
          {new Date(row.expected_date).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })}
        </div>
        <div className="text-[11px] mt-0.5 font-medium" style={{ color: rd.color }}>
          {rd.label}
        </div>
      </div>

      <div className="flex-1 min-w-0">
        <div className="text-sm font-semibold truncate text-[var(--color-text-primary)]">
          {row.title}
        </div>
        <div className="text-[11px] mt-0.5 text-[var(--color-text-muted)]">
          {CAT[row.category] ?? row.category}
          {row.notes && (
            <> <span className="text-[var(--color-border)]">·</span> <span className="italic">{row.notes}</span></>
          )}
        </div>
      </div>

      <div className="text-sm font-semibold flex-shrink-0 text-[var(--color-success)]">
        {formatCurrency(row.amount)}
      </div>

      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
        <Button disabled={pending}
          onClick={() => start(() => markIncomeReceivedAction(row.id))}
          title="Tahsil Edildi → Finance'a yazar"
          variant="ghost" size="icon-sm" type="button"
        >
          <CheckCircle2 size={15} />
        </Button>
        <Button disabled={pending}
          onClick={() => start(() => cancelIncomeAction(row.id))}
          title="İptal"
          variant="ghost" size="icon-sm" type="button"
        >
          <XCircle size={15} />
        </Button>
      </div>
    </div>
  );
}

// ── Gider Satırı ──────────────────────────────────────────────────────────────

function ExpenseRow({ row }: { row: ExpectedExpense }) {
  const [pending, start] = useTransition();
  const rd = relDate(row.due_date);

  return (
    <div className="flex items-center gap-4 py-3 border-b group last:border-0 border-[var(--color-border)]"
    >
      <div className="w-16 flex-shrink-0 text-center">
        <div className="text-xs font-semibold text-[var(--color-text-primary)]">
          {new Date(row.due_date).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })}
        </div>
        <div className="text-[11px] mt-0.5 font-medium" style={{ color: rd.color }}>
          {rd.label}
        </div>
      </div>

      <div className="flex-1 min-w-0">
        <div className="text-sm font-semibold truncate text-[var(--color-text-primary)]">
          {row.title}
        </div>
        <div className="text-[11px] mt-0.5 italic text-[var(--color-text-muted)]">
          {row.category}
          {row.notes && (
            <> <span className="text-[var(--color-border)]">·</span> {row.notes}</>
          )}
        </div>
      </div>

      <div className="text-sm font-semibold flex-shrink-0 text-[var(--color-error)]">
        {formatCurrency(row.amount)}
      </div>

      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
        <Button disabled={pending}
          onClick={() => start(() => markExpensePaidAction(row.id))}
          title="Ödendi → Finance'a yazar"
          variant="ghost" size="icon-sm" type="button"
        >
          <CheckCircle2 size={15} />
        </Button>
        <Button disabled={pending}
          onClick={() => start(() => cancelExpenseAction(row.id))}
          title="İptal"
          variant="ghost" size="icon-sm" type="button"
        >
          <XCircle size={15} />
        </Button>
      </div>
    </div>
  );
}

// ── Aylık Bar ─────────────────────────────────────────────────────────────────

function MonthlyChart({ points }: { points: MonthlyPoint[] }) {
  const maxVal = Math.max(...points.flatMap((p) => [p.income, p.expense]), 1);

  return (
    <div className="grid grid-cols-6 gap-2 items-end" style={{ height: '112px' }}>
      {points.map((p) => {
        const incH = Math.round((p.income  / maxVal) * 80);
        const expH = Math.round((p.expense / maxVal) * 80);
        return (
          <div key={p.month} className="flex flex-col items-center gap-1 group relative">
            {/* Tooltip */}
            <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 rounded-[var(--radius-md)] px-2 py-1.5 text-[11px] whitespace-nowrap opacity-0 group-hover:opacity-100 z-10 pointer-events-none transition-opacity space-y-0.5 surface-control bg-[var(--color-bg-tertiary)]"
            >
              <div className="text-[var(--color-success)]">+{formatCurrency(p.income)}</div>
              <div className="text-[var(--color-error)]">-{formatCurrency(p.expense)}</div>
              <div style={{ color: p.net >= 0 ? 'var(--color-info)' : 'var(--color-error)' }}>
                Net: {formatCurrency(p.net)}
              </div>
            </div>
            <div className="flex gap-0.5 items-end w-full px-0.5" style={{ height: '80px' }}>
              <div className="flex-1 rounded-t-[4px] transition-all bg-[var(--color-success)]"
                style={{ height: `${incH}%`, minHeight: incH ? 2 : 0 }} />
              <div className="flex-1 rounded-t-[4px] transition-all bg-[var(--color-error)]"
                style={{ height: `${expH}%`, minHeight: expH ? 2 : 0 }} />
            </div>
            <span className="text-[11px] text-center leading-tight text-[var(--color-text-muted)]"
              >{p.label}</span>
          </div>
        );
      })}
    </div>
  );
}

// ── Empty state ───────────────────────────────────────────────────────────────

function Empty({ label }: { label: string }) {
  return (
    <EmptyState icon={Calendar} title={label} text="Yeni Kayıt ile beklenen gelir ya da gider ekle." />
  );
}

// ── Ana Bileşen ───────────────────────────────────────────────────────────────

export function CashFlowClient({ data }: { data: CashFlowSummary }) {
  const [tab, setTab]     = useState<'income' | 'expense'>('income');
  const [modal, setModal] = useState(false);
  const pos = data.projectedBalance >= 0;

  const tabs = [
    { key: 'income'  as const, label: 'Beklenen Gelirler', count: data.pendingIncomes.length,  icon: TrendingUp },
    { key: 'expense' as const, label: 'Bekleyen Giderler', count: data.pendingExpenses.length, icon: TrendingDown },
  ];

  return (
    <>
      <AddEntryModal open={modal} onClose={() => setModal(false)} />

      <div className="space-y-2">

        <PageAction>
          <Button onClick={() => setModal(true)} type="button"><Plus className="h-4 w-4" /> Yeni Kayıt</Button>
        </PageAction>

        {/* Özet kartlar */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <KpiCard
            label="Beklenen Gelir" info="Henüz tahsil edilmemiş beklenen gelirlerin toplamı"
            value={formatCurrency(data.totalExpectedIncome)}
            hint={`${data.pendingIncomes.length} kayıt bekliyor`}
          />
          <KpiCard
            label="Bekleyen Gider" info="Henüz ödenmemiş planlı giderlerin toplamı"
            value={formatCurrency(data.totalExpectedExpense)}
            hint={`${data.pendingExpenses.length} ödeme planlandı`}
          />
          <KpiCard
            label="Tahmini Dönem Sonu" info="Beklenen gelirler girip giderler ödendiğinde kalacak tutar"
            value={formatCurrency(data.projectedBalance)}
            hint={pos ? 'Pozitif tahmini bakiye' : 'Dikkat: açık pozisyon'}
          />
        </div>

        {/* Bu ay gerçekleşen */}
        {(data.currentMonthIncome > 0 || data.currentMonthExpense > 0) && (
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: 'Bu Ay Tahsil Edildi', val: data.currentMonthIncome,  icon: <ArrowUpRight   size={16} />, color: 'var(--color-success)' },
              { label: 'Bu Ay Ödendi',         val: data.currentMonthExpense, icon: <ArrowDownRight size={16} />, color: 'var(--color-error)'   },
            ].map((item) => (
              <div key={item.label}
                className="surface-card px-4 py-3 flex items-center gap-3"
                >
                <div style={{ color: item.color }}>{item.icon}</div>
                <div>
                  <div className="text-xs font-medium text-[var(--color-text-secondary)]">
                    {item.label}
                  </div>
                  <div className="text-lg font-semibold" style={{ color: item.color }}>
                    {formatCurrency(item.val)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Aylık projeksiyon */}
        <div className="surface-card p-5"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-medium text-[var(--color-text-primary)]">
              Aylık Projeksiyon (6 ay)
            </h2>
            <div className="flex items-center gap-4 text-xs text-[var(--color-text-muted)]">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-[var(--radius-sm)] inline-block bg-[var(--color-success)]" />
                Gelir
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-[var(--radius-sm)] inline-block bg-[var(--color-error)]" />
                Gider
              </span>
            </div>
          </div>
          {data.monthlyProjection.every((p) => p.income === 0 && p.expense === 0) ? (
            <p className="text-sm text-center py-6 text-[var(--color-text-muted)]">
              Henüz kayıt yok — &ldquo;Yeni Kayıt&rdquo; ile ekle.
            </p>
          ) : (
            <MonthlyChart points={data.monthlyProjection} />
          )}
        </div>

        {/* Listeler */}
        <div className="surface-card overflow-hidden"
        >
          {/* Sekme başlıkları */}
          <div className="border-b border-[var(--color-border)] px-4 py-3">
            <SegmentedControl
              items={tabs.map((t) => ({ key: t.key, label: t.label, icon: t.icon, count: t.count, active: tab === t.key, onClick: () => setTab(t.key) }))}
            />
          </div>

          <div className="p-4">
            {tab === 'income' && (
              data.pendingIncomes.length === 0
                ? <Empty label="Bekleyen gelir kaydı yok" />
                : data.pendingIncomes.map((r) => <IncomeRow key={r.id} row={r} />)
            )}
            {tab === 'expense' && (
              data.pendingExpenses.length === 0
                ? <Empty label="Bekleyen gider kaydı yok" />
                : data.pendingExpenses.map((r) => <ExpenseRow key={r.id} row={r} />)
            )}
          </div>
        </div>

        <p className="text-xs text-center pb-2 text-[var(--color-text-muted)]">
          Onay düğmesine basınca tahsilat ya da ödeme Finans sayfasına otomatik yansır
        </p>
      </div>
    </>
  );
}
