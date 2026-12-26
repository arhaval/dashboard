/**
 * Payments Page
 * Lists all payments (Server Component)
 * Admin-only access (enforced by RLS)
 * Four tabs: Payables (default), Planned Payments (PENDING), Completed Payments (PAID), Realized Transactions
 */

import { EmptyState } from '@/components/ui/empty-state';
import { redirect } from 'next/navigation';
import { PageShell } from '@/components/layout';
import { Pager } from '@/components/ui/pager';
import { paginate, parsePage } from '@/lib/paginate';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { KpiCard } from '@/components/ui/kpi-card';
import { paymentService, userService, financeService, workItemService } from '@/services';
import { cn, formatDate, formatCurrency } from '@/lib/utils';
import { tr } from '@/lib/i18n';
import { Wallet } from 'lucide-react';
import { PaymentFilters } from './filters';
import { PaymentDeleteButton } from './delete-button';
import { LinkTabs } from '@/components/ui/link-tabs';
import { MONEY_TABS } from '@/constants/hub-tabs';
import { PaymentsTabs } from './payments-tabs';
import { PayablesView } from './payables-view';
import { SelectablePaymentsTable } from './selectable-payments-table';
import { RealizedTransactionForm } from './realized-transaction-form';
import { RealizedTransactionsTable } from './realized-transactions-table';
import { UserPaymentsView } from './user-payments-view';
import type { Payment, PaymentStatus } from '@/types';

type TabType = 'due' | 'planned' | 'completed' | 'realized';

function getWorkItemsSummary(payment: Payment): string {
  if (!payment.payment_items || payment.payment_items.length === 0) {
    return '—';
  }

  const items = payment.payment_items;
  if (items.length === 1) {
    const item = items[0].work_item;
    return item?.match_name || item?.content_name || 'Work Item';
  }

  return `${items.length} iş kalemi`;
}

interface PaymentsTableProps {
  payments: Payment[];
}

/**
 * Read-only payments table used for the "Yapılan Ödemeler" (Completed) tab
 */
function CompletedPaymentsTable({ payments }: PaymentsTableProps) {
  if (payments.length === 0) {
    return (
      <div className="surface-card">
        <EmptyState icon={Wallet} title="Yapılmış ödeme yok" text="Bekleyen bir ödemeyi tamamladığında buraya geçer." />
      </div>
    );
  }

  return (
    <>
      {/* Mobile: one card per payment */}
      <div className="space-y-3 md:hidden">
        {payments.map((payment) => (
          <div
            key={payment.id}
            className="surface-control p-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-[var(--color-text-primary)]">
                  {payment.user?.full_name || '—'}
                </p>
                <p className="mt-0.5 truncate text-xs text-[var(--color-text-secondary)]">
                  {getWorkItemsSummary(payment)}
                </p>
                <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                  {formatDate(payment.payment_date)}
                </p>
              </div>
              <span className="shrink-0 text-sm font-semibold text-[var(--color-text-primary)]">
                {formatCurrency(payment.amount)}
              </span>
            </div>
            <div className="mt-2 flex justify-end border-t border-[var(--color-border)] pt-2">
              <PaymentDeleteButton paymentId={payment.id} />
            </div>
          </div>
        ))}
      </div>

      {/* Desktop: table */}
      <div className="surface-card hidden overflow-hidden md:block">
      <div className="overflow-x-auto">
      <table className="w-full min-w-[460px]">
        <thead>
          <tr className="border-b border-[var(--color-border)]">
            <th className="px-3 py-3 text-left text-xs font-medium text-[var(--color-text-secondary)] sm:px-4">
              {tr.payment.fields.date}
            </th>
            <th className="px-3 py-3 text-left text-xs font-medium text-[var(--color-text-secondary)] sm:px-4">
              {tr.payment.fields.user}
            </th>
            <th className="hidden px-3 py-3 text-left text-xs font-medium text-[var(--color-text-secondary)] sm:table-cell sm:px-4">
              {tr.payment.fields.items}
            </th>
            <th className="px-3 py-3 text-right text-xs font-medium text-[var(--color-text-secondary)] sm:px-4">
              {tr.payment.fields.amount}
            </th>
            <th className="px-3 py-3 text-right text-xs font-medium text-[var(--color-text-secondary)] sm:px-4">
              {tr.table.actions}
            </th>
          </tr>
        </thead>
        <tbody>
          {payments.map((payment, index) => (
            <tr
              key={payment.id}
              className={cn(
                'border-b border-[var(--color-border)] last:border-b-0',
                index % 2 === 0
                  ? 'bg-[var(--color-table-row-even)]'
                  : 'bg-[var(--color-table-row-odd)]'
              )}
            >
              <td className="px-3 py-3 text-xs text-[var(--color-text-muted)] sm:px-4 sm:text-sm">
                {formatDate(payment.payment_date)}
              </td>
              <td className="px-3 py-3 text-xs text-[var(--color-text-primary)] sm:px-4 sm:text-sm">
                {payment.user?.full_name || '—'}
              </td>
              <td className="hidden px-3 py-3 text-xs text-[var(--color-text-secondary)] sm:table-cell sm:px-4 sm:text-sm">
                {getWorkItemsSummary(payment)}
              </td>
              <td className="px-3 py-3 text-right text-xs text-[var(--color-text-primary)] sm:px-4 sm:text-sm">
                {formatCurrency(payment.amount)}
              </td>
              <td className="px-3 py-3 text-right sm:px-4">
                <PaymentDeleteButton paymentId={payment.id} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      </div>
    </>
  );
}

interface PageProps {
  searchParams: Promise<{
    tab?: string;
    status?: string;
    user_id?: string;
    type?: string;
    category?: string;
    sayfa?: string;
  }>;
}

export default async function PaymentsPage({ searchParams }: PageProps) {
  const params = await searchParams;

  // Determine active tab
  const tabParam = params.tab;
  const activeTab: TabType =
    tabParam === 'completed' ? 'completed' :
    tabParam === 'realized' ? 'realized' :
    tabParam === 'planned' ? 'planned' :
    'due';

  // Get current user
  const currentUser = await userService.getCurrentUser();

  if (!currentUser) {
    redirect('/login');
  }

  const isAdmin = currentUser.role === 'ADMIN';

  // Non-admin user view: show their earnings
  if (!isAdmin) {
    const [paidWorkItems, approvedWorkItems, userPayments, userTransactions] = await Promise.all([
      workItemService.getAll({ user_id: currentUser.id, status: 'PAID' }),
      workItemService.getAll({ user_id: currentUser.id, status: 'APPROVED' }),
      paymentService.getByUserId(currentUser.id),
      financeService.getByUserId(currentUser.id),
    ]);

    return (
      <UserPaymentsView
        currentUser={currentUser}
        paidWorkItems={paidWorkItems}
        approvedWorkItems={approvedWorkItems}
        userPayments={userPayments}
        userTransactions={userTransactions}
      />
    );
  }

  // ---- Admin views below ----

  // Ödenecekler (varsayılan): kişi kişi toplu onay ve ödeme
  if (activeTab === 'due') {
    return (
      <PageShell title={tr.pages.payments.title} description={tr.pages.payments.subtitle}>
        <LinkTabs items={MONEY_TABS} className="mb-6" />
        <PaymentsTabs activeTab={activeTab} />
        <PayablesView adminId={currentUser.id} userId={params.user_id} />
      </PageShell>
    );
  }

  // Realized Transactions tab
  if (activeTab === 'realized') {
    const [users, transactions, financeStats] = await Promise.all([
      userService.getAll(),
      financeService.getAll(),
      financeService.getStats(),
    ]);

    return (
      <PageShell
        title={tr.pages.payments.title}
        description={tr.pages.payments.subtitle}
      >
        <LinkTabs items={MONEY_TABS} className="mb-6" />
        <PaymentsTabs activeTab={activeTab} />

        {/* Stats Summary for Realized Transactions */}
        <div className="mb-6 grid grid-cols-2 gap-2 lg:grid-cols-4">
          <KpiCard label="Toplam İşlem" info="Defterdeki gelir ve gider kayıtlarının sayısı" value={financeStats.transactionCount.toString()} hint="Kayıtlı işlem" />
          <KpiCard label="Gelir" info="Defterdeki bütün gelirlerin toplamı" value={formatCurrency(financeStats.totalIncome)} hint="Toplam" />
          <KpiCard label="Gider" info="Defterdeki bütün giderlerin toplamı" value={formatCurrency(financeStats.totalExpenses)} hint="Toplam" />
          <KpiCard label="Net Bakiye" info="Toplam gelir eksi toplam gider" value={formatCurrency(financeStats.netBalance)} hint={financeStats.netBalance >= 0 ? 'Kârlı' : 'Zararlı'} />
        </div>

        {/* Add Transaction Form */}
        <div className="mb-6">
          <RealizedTransactionForm users={users} />
        </div>

        {/* Transactions Table */}
        <RealizedTransactionsTable transactions={transactions} />
      </PageShell>
    );
  }

  // Completed Payments tab (PAID only, read-only)
  if (activeTab === 'completed') {
    const filters: { status: PaymentStatus; user_id?: string } = {
      status: 'PAID',
    };

    if (params.user_id) {
      filters.user_id = params.user_id;
    }

    const [users, payments] = await Promise.all([
      userService.getAll(),
      paymentService.getAll(filters),
    ]);

    // Toplamlar TÜM ödemeden hesaplanıyor, tablo sayfalanıyor: kümülatif
    // tutarın görünen sayfaya göre değişmesi yanlış olurdu.
    const totalPaidAmount = payments.reduce((sum, p) => sum + (p.amount || 0), 0);
    const paged = paginate(payments, parsePage(params.sayfa));

    return (
      <PageShell
        title={tr.pages.payments.title}
        description={tr.pages.payments.subtitle}
      >
        <LinkTabs items={MONEY_TABS} className="mb-6" />
        <PaymentsTabs activeTab={activeTab} />

        {/* Stats Summary */}
        <div className="mb-6 grid grid-cols-2 gap-2">
          <KpiCard label="Tamamlanan Ödeme" info="Ekibe yapılan ödemelerin sayısı" value={payments.length.toString()} hint="Tüm zamanlar" />
          <KpiCard label="Toplam Ödenen" info="Ekibe bugüne kadar ödenen toplam" value={formatCurrency(totalPaidAmount)} hint="Kümülatif" />
        </div>

        {/* User filter only (no status filter) */}
        <PaymentFilters
          currentUserId={params.user_id}
          users={users}
          showStatusFilter={false}
        />

        {/* Completed Payments Table */}
        <CompletedPaymentsTable payments={paged.rows} />
        <Pager paged={paged} basePath="/payments" params={params} label="ödeme" />
      </PageShell>
    );
  }

  // Planned Payments tab (PENDING only, with bulk select)
  const filters: { status: PaymentStatus; user_id?: string } = {
    status: 'PENDING',
  };

  if (params.user_id) {
    filters.user_id = params.user_id;
  }

  const [users, payments, stats] = await Promise.all([
    userService.getAll(),
    paymentService.getAll(filters),
    paymentService.getStats(),
  ]);

  return (
    <PageShell
      title={tr.pages.payments.title}
      description={tr.pages.payments.subtitle}
    >
      <LinkTabs items={MONEY_TABS} className="mb-6" />
      <PaymentsTabs activeTab={activeTab} />

      {/* ── Stat Cards ── */}
      <div className="mb-6 grid grid-cols-2 gap-2 lg:grid-cols-4">
        <KpiCard
          label="Bekleyen Ödeme" info="Oluşturulmuş ama henüz yapılmamış ödemeler"
          value={stats.pending.toString()}
          hint="İşlem bekliyor"
        />
        <KpiCard
          label="Tamamlanan" info="Yapılmış ödemelerin sayısı"
          value={stats.paid.toString()}
          hint="Ödenmiş"
        />
        <KpiCard
          label="Toplam Ödenen" info="Ekibe bugüne kadar ödenen toplam"
          value={formatCurrency(stats.totalAmount)}
          hint="Tüm zamanlar"
        />
        <KpiCard
          label="Bu Sefer Ödenecek" info="Aşağıdaki listede bekleyen ödemelerin toplamı"
          value={formatCurrency(payments.reduce((s, p) => s + (p.amount || 0), 0))}
          hint={`${payments.length} ödeme seçili`}
        />
      </div>

      {/* ── Per-User Breakdown ── */}
      {payments.length > 0 && (() => {
        const byUser = new Map<string, { name: string; amount: number; count: number }>();
        for (const p of payments) {
          const key = p.user_id;
          const ex = byUser.get(key) ?? { name: p.user?.full_name ?? '—', amount: 0, count: 0 };
          ex.amount += p.amount || 0;
          ex.count += 1;
          byUser.set(key, ex);
        }
        const userList = Array.from(byUser.values()).sort((a, b) => b.amount - a.amount);

        return (
          <Card className="mb-6">
            <CardHeader className="pb-3">
              <CardTitle>
                Kişi Bazlı Ödeme Özeti
              </CardTitle>
              <p className="text-xs text-[var(--color-text-muted)]">Bekleyen ödemeler kişiye göre</p>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {userList.map((u) => {
                  const maxAmount = userList[0].amount;
                  const pct = maxAmount > 0 ? Math.round((u.amount / maxAmount) * 100) : 0;
                  return (
                    <div key={u.name}>
                      <div className="mb-1 flex items-center justify-between">
                        <span className="text-sm font-medium text-[var(--color-text-primary)]">{u.name}</span>
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-[var(--color-text-muted)]">{u.count} ödeme</span>
                          <span className="text-sm font-semibold text-[var(--color-text-primary)]">
                            {formatCurrency(u.amount)}
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-bg-tertiary)]">
                        <div
                          className="h-full rounded-full bg-[var(--color-accent)] transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        );
      })()}

      {/* User filter */}
      <PaymentFilters
        currentUserId={params.user_id}
        users={users}
        showStatusFilter={false}
      />

      {/* Selectable Payments Table with bulk pay */}
      <SelectablePaymentsTable payments={payments} />
    </PageShell>
  );
}
