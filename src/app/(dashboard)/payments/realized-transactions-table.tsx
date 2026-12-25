'use client';

/**
 * Realized Transactions Table
 * Shows list of manual income/expense transactions
 */

import { EmptyState } from '@/components/ui/empty-state';
import { useActionTransition } from '@/hooks/use-action-transition';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import { tr } from '@/lib/i18n';
import { ReceiptText, Trash2, ArrowUpCircle, ArrowDownCircle } from 'lucide-react';
import { deleteRealizedTransaction } from './realized-actions';
import type { Transaction } from '@/types';
import { Button } from '@/components/ui/button';

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString('tr-TR', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
  }).format(amount);
}

interface DeleteButtonProps {
  transactionId: string;
}

function DeleteButton({ transactionId }: DeleteButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useActionTransition();
  const [showConfirm, setShowConfirm] = useState(false);

  const handleDelete = () => {
    startTransition(async () => {
      const result = await deleteRealizedTransaction(transactionId);
      if (!result.error) {
        router.refresh();
      }
    });
  };

  if (showConfirm) {
    return (
      <div className="flex items-center gap-1">
        <Button
          onClick={handleDelete}
          disabled={isPending}
          variant="destructive" size="xs" type="button"
        >
          {isPending ? '...' : tr.confirm.yes}
        </Button>
        <Button
          onClick={() => setShowConfirm(false)}
          variant="ghost" size="xs" type="button"
        >
          {tr.actions.cancel}
        </Button>
      </div>
    );
  }

  return (
    <Button
      onClick={() => setShowConfirm(true)}
      variant="danger" size="icon-sm" type="button"
      title={tr.actions.delete}
    >
      <Trash2 className="h-4 w-4" />
    </Button>
  );
}

interface RealizedTransactionsTableProps {
  transactions: Transaction[];
}

export function RealizedTransactionsTable({ transactions }: RealizedTransactionsTableProps) {
  if (transactions.length === 0) {
    return (
      <div className="surface-card">
        <EmptyState icon={ReceiptText} title={tr.payment.realized.noTransactions} />
      </div>
    );
  }

  return (
    <div className="surface-card overflow-hidden">
      <div className="overflow-x-auto"><table className="w-full">
        <thead>
          <tr className="border-b border-[var(--color-border)]">
            <th className="px-4 py-3 text-left text-sm font-medium text-[var(--color-text-secondary)]">
              {tr.transaction.fields.type}
            </th>
            <th className="px-4 py-3 text-left text-sm font-medium text-[var(--color-text-secondary)]">
              {tr.transaction.fields.date}
            </th>
            <th className="px-4 py-3 text-left text-sm font-medium text-[var(--color-text-secondary)]">
              {tr.transaction.fields.category}
            </th>
            <th className="px-4 py-3 text-left text-sm font-medium text-[var(--color-text-secondary)]">
              {tr.payment.fields.user}
            </th>
            <th className="px-4 py-3 text-left text-sm font-medium text-[var(--color-text-secondary)]">
              {tr.transaction.fields.description}
            </th>
            <th className="px-4 py-3 text-right text-sm font-medium text-[var(--color-text-secondary)]">
              {tr.transaction.fields.amount}
            </th>
            <th className="px-4 py-3 text-right text-sm font-medium text-[var(--color-text-secondary)]">
              {tr.table.actions}
            </th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((transaction, index) => (
            <tr
              key={transaction.id}
              className={cn(
                'border-b border-[var(--color-border)] last:border-b-0',
                index % 2 === 0
                  ? 'bg-[var(--color-table-row-even)]'
                  : 'bg-[var(--color-table-row-odd)]'
              )}
            >
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  {transaction.type === 'INCOME' ? (
                    <ArrowUpCircle className="h-4 w-4 text-[var(--color-success)]" />
                  ) : (
                    <ArrowDownCircle className="h-4 w-4 text-[var(--color-error)]" />
                  )}
                  <span
                    className={cn(
                      'text-sm font-medium',
                      transaction.type === 'INCOME'
                        ? 'text-[var(--color-success)]'
                        : 'text-[var(--color-error)]'
                    )}
                  >
                    {transaction.type === 'INCOME'
                      ? tr.transaction.type.INCOME
                      : tr.transaction.type.EXPENSE}
                  </span>
                </div>
              </td>
              <td className="px-4 py-3 text-sm text-[var(--color-text-muted)]">
                {formatDate(transaction.transaction_date)}
              </td>
              <td className="px-4 py-3 text-sm text-[var(--color-text-primary)]">
                {transaction.category}
              </td>
              <td className="px-4 py-3 text-sm text-[var(--color-text-secondary)]">
                {transaction.user?.full_name || '—'}
              </td>
              <td className="px-4 py-3 text-sm text-[var(--color-text-secondary)]">
                {transaction.description || '—'}
              </td>
              <td className="px-4 py-3 text-right">
                <span
                  className={cn(
                    'text-sm font-medium',
                    transaction.type === 'INCOME'
                      ? 'text-[var(--color-success)]'
                      : 'text-[var(--color-error)]'
                  )}
                >
                  {transaction.type === 'INCOME' ? '+' : '-'}
                  {formatCurrency(transaction.amount)}
                </span>
              </td>
              <td className="px-4 py-3 text-right">
                <DeleteButton transactionId={transaction.id} />
              </td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </div>
  );
}
