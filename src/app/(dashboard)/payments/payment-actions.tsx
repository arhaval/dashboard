/**
 * Payment Actions Component
 * Minimal client component for payment row actions
 */

'use client';

import * as React from 'react';
import { markPaymentAsPaid, cancelPayment } from './actions';
import type { PaymentStatus } from '@/types';
import { Button } from '@/components/ui/button';

interface PaymentActionsProps {
  paymentId: string;
  status: PaymentStatus;
}

export function PaymentActions({ paymentId, status }: PaymentActionsProps) {
  const [isPending, setIsPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  if (status !== 'PENDING') {
    return <span className="text-sm text-[var(--color-text-muted)]">—</span>;
  }

  const handleMarkPaid = async () => {
    setIsPending(true);
    setError(null);

    const result = await markPaymentAsPaid(paymentId);

    setIsPending(false);

    if (!result.success) {
      setError(result.error || 'Failed to mark as paid');
    }
  };

  const handleCancel = async () => {
    setIsPending(true);
    setError(null);

    const result = await cancelPayment(paymentId);

    setIsPending(false);

    if (!result.success) {
      setError(result.error || 'Failed to cancel');
    }
  };

  return (
    <div className="relative flex items-center justify-end gap-2">
      <Button
        onClick={handleMarkPaid}
        disabled={isPending}
        variant="secondary" size="xs" type="button"
      >
        {isPending ? '...' : 'Öde'}
      </Button>
      <Button
        onClick={handleCancel}
        disabled={isPending}
        variant="danger" size="xs" type="button"
      >
        İptal
      </Button>
      {error && (
        <span className="absolute right-0 top-full mt-1 whitespace-nowrap text-xs text-[var(--color-error)]">
          {error}
        </span>
      )}
    </div>
  );
}
