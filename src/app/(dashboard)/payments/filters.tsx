/**
 * Payment Filters Component
 * Client component for filter controls
 * Supports hiding status filter (for completed tab)
 */

'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { tr } from '@/lib/i18n';
import type { User } from '@/types';
import { Select } from '@/components/ui/select';
import { Button } from '@/components/ui/button';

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

  return (
    <div className="mb-6 flex flex-wrap items-center gap-3">
      {/* Status Filter */}
      {showStatusFilter && (
        <Select
        className="w-auto"
          value={currentStatus || ''}
          onChange={(e) => updateFilter('status', e.target.value)}
        >
          {statusOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      )}

      {/* User Filter */}
      {users.length > 0 && (
        <Select
        className="w-auto"
          value={currentUserId || ''}
          onChange={(e) => updateFilter('user_id', e.target.value)}
        >
          <option value="">{tr.filter.allUsers}</option>
          {users.map((user) => (
            <option key={user.id} value={user.id}>
              {user.full_name}
            </option>
          ))}
        </Select>
      )}

      {/* Clear Filters */}
      {hasActiveFilters && (
        <Button
          onClick={clearFilters}
          variant="ghost" size="sm" type="button"
        >
          {tr.filter.clearFilters}
        </Button>
      )}
    </div>
  );
}
