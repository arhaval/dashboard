'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { tr } from '@/lib/i18n';
import { CS2_MATCH_STATUSES } from '@/constants';
import { Select } from '@/components/ui/select';

export function MatchFilters() {
  const router = useRouter();
  const searchParams = useSearchParams();

  function updateFilter(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    router.push(`/matches?${params.toString()}`);
  }

  return (
    <div className="flex gap-3">
      <Select
        value={searchParams.get('status') || ''}
        onChange={(e) => updateFilter('status', e.target.value)}
        className="w-auto"
      >
        <option value="">{tr.cs2.allStatuses}</option>
        {CS2_MATCH_STATUSES.map((s) => (
          <option key={s} value={s}>
            {tr.cs2.status[s]}
          </option>
        ))}
      </Select>
    </div>
  );
}
