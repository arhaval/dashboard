/**
 * Status Control Component
 * Minimal client component for updating work item status
 * Admin-only, server action based
 */

'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { updateWorkItemStatus } from './actions';
import type { WorkStatus } from '@/types';

interface StatusControlProps {
  workItemId: string;
  currentStatus: WorkStatus;
  isAdmin: boolean;
  isOwnItem: boolean;
}

const STATUS_LABEL: Record<WorkStatus, string> = { DRAFT: 'Taslak', APPROVED: 'Onaylı', PAID: 'Ödendi' };

function getStatusStyles(status: WorkStatus) {
  switch (status) {
    case 'DRAFT':
      return 'bg-[var(--color-warning-muted)] text-[var(--color-warning)]';
    case 'APPROVED':
      return 'bg-[var(--color-info-muted)] text-[var(--color-info)]';
    case 'PAID':
      return 'bg-[var(--color-success-muted)] text-[var(--color-success)]';
  }
}

function getNextStatus(current: WorkStatus): WorkStatus | null {
  switch (current) {
    case 'DRAFT':
      return 'APPROVED';
    // Ödendi yalnız Ödemeler sayfasından: oradan geçince gider defterine de yazılır.
    case 'APPROVED':
    case 'PAID':
      return null;
  }
}

export function StatusControl({
  workItemId,
  currentStatus,
  isAdmin,
  isOwnItem,
}: StatusControlProps) {
  const [isPending, setIsPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const nextStatus = getNextStatus(currentStatus);
  const canChange = isAdmin && !isOwnItem && nextStatus !== null;

  const handleStatusChange = async () => {
    if (!canChange || !nextStatus) return;

    setIsPending(true);
    setError(null);

    const result = await updateWorkItemStatus(workItemId, nextStatus);

    setIsPending(false);

    if (!result.success) {
      setError(result.error || 'Güncellenemedi');
    }
  };

  // Non-admin or own item: show static badge
  if (!canChange) {
    return (
      <span
        className={cn(
          'inline-block rounded-full px-2 py-0.5',
          'text-xs font-medium',
          getStatusStyles(currentStatus)
        )}
      >
        {STATUS_LABEL[currentStatus]}
      </span>
    );
  }

  // Admin with changeable status: show clickable badge
  return (
    <div className="relative">
      <button
        onClick={handleStatusChange}
        disabled={isPending}
        className={cn(
          'inline-flex items-center gap-1 rounded-full px-2 py-0.5',
          'text-xs font-medium',
          'transition-all hover:opacity-80',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          getStatusStyles(currentStatus)
        )}
        title={`Tıkla: ${STATUS_LABEL[nextStatus]} yap`}
      >
        {isPending ? (
          <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
        ) : (
          STATUS_LABEL[currentStatus]
        )}
        {!isPending && <span className="text-[11px]">→</span>}
      </button>
      {error && (
        <span className="absolute left-0 top-full mt-1 whitespace-nowrap text-xs text-[var(--color-error)]">
          {error}
        </span>
      )}
    </div>
  );
}
