/**
 * Payment Filters Component
 * Client component for filter controls
 * Supports hiding status filter (for completed tab)
 */

'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { cn } from '@/lib/utils';
import { tr } from '@/lib/i18n';
import type { User } from '@/types';

interface PaymentFiltersProps {
  currentStatus?: string;
  currentUserId?: string;
  users: User[];
  showStatusFilter?: boolean;
}

const statusOptions = [
  { value: '', label: tr.filter.allStatus },
  { value: 'PENDING', label: tr.filter.pending },
  { value: 'PAID', label: tr.filter.paid },
  { value: 'CANCELLED', label: tr.filter.cancelled },
];

export function PaymentFilters({ currentStatus, currentUserId, users, showStatusFilter = true }: PaymentFiltersProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const updateFilter = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());

    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }

    router.push(`/payments?${params.toString()}`);
  };

  const clearFilters = () => {
    // Preserve tab param when clearing filters
    const params = new URLSearchParams();
    const tab = searchParams.get('tab');
    if (tab) params.set('tab', tab);
    router.push(`/payments?${params.toString()}`);
  };

  const hasActiveFilters = (showStatusFilter && currentStatus) || currentUserId;

  const selectClassName = cn(
    'h-9 rounded-[var(--radius-md)] border bg-[var(--color-surface-sunken)]',
    'px-3 text-sm',
    'text-[var(--color-text-primary)]',
    'border-[var(--color-border)] hover:border-[var(--color-border-hover)]',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]'
  );

  return (
    <div className="mb-6 flex flex-wrap items-center gap-3">
      {/* Status Filter */}
      {showStatusFilter && (
        <select
          value={currentStatus || ''}
          onChange={(e) => updateFilter('status', e.target.value)}
          className={selectClassName}
        >
          {statusOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}

      {/* User Filter */}
      {users.length > 0 && (
        <select
          value={currentUserId || ''}
          onChange={(e) => updateFilter('user_id', e.target.value)}
          className={selectClassName}
        >
          <option value="">{tr.filter.allUsers}</option>
          {users.map((user) => (
            <option key={user.id} value={user.id}>
              {user.full_name}
            </option>
          ))}
        </select>
      )}

      {/* Clear Filters */}
      {hasActiveFilters && (
        <button
          onClick={clearFilters}
          className={cn(
            'h-9 rounded-[var(--radius-md)] px-3',
            'text-sm text-[var(--color-text-muted)]',
            'hover:bg-[var(--color-bg-tertiary)] hover:text-[var(--color-text-primary)]',
            'transition-colors'
          )}
        >
          {tr.filter.clearFilters}
        </button>
      )}
    </div>
  );
}
