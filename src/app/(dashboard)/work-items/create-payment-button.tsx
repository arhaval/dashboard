/**
 * Create Payment Button Component
 * Minimal client component for creating payment from work item
 */

'use client';

import * as React from 'react';
import { createPaymentFromWorkItems } from '@/app/(dashboard)/payments/actions';
import { Button } from '@/components/ui/button';

interface CreatePaymentButtonProps {
  workItemId: string;
  userId: string;
}

export function CreatePaymentButton({ workItemId, userId }: CreatePaymentButtonProps) {
  const [isPending, setIsPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState(false);

  const handleClick = async () => {
    setIsPending(true);
    setError(null);

    const result = await createPaymentFromWorkItems(userId, [workItemId]);

    setIsPending(false);

    if (result.success) {
      setSuccess(true);
    } else {
      setError(result.error || 'Ödeme oluşturulamadı');
    }
  };

  if (success) {
    return (
      <span className={[
        'inline-block rounded-full px-2 py-0.5',
        'text-xs font-medium',
        'bg-[var(--color-warning-muted)] text-[var(--color-warning)]'
      ].join(' ')}>
        Ödeme Bekliyor
      </span>
    );
  }

  return (
    <div className="relative">
      <Button
        onClick={handleClick}
        disabled={isPending}
        variant="default" size="xs" type="button"
      >
        {isPending ? '...' : 'Ödeme Oluştur'}
      </Button>
      {error && (
        <span className="absolute left-0 top-full mt-1 whitespace-nowrap text-xs text-[var(--color-error)]">
          {error}
        </span>
      )}
    </div>
  );
}
