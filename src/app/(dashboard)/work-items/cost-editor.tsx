/**
 * Cost Editor Component
 * Minimal client component for editing work item cost (admin only, DRAFT items)
 */

'use client';

import * as React from 'react';
import { updateWorkItemCost } from './actions';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

interface CostEditorProps {
  workItemId: string;
  currentCost: number | null;
  canEdit: boolean;
}

function formatCurrency(amount: number | null) {
  if (amount === null) return '—';
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
  }).format(amount);
}

export function CostEditor({ workItemId, currentCost, canEdit }: CostEditorProps) {
  const [isEditing, setIsEditing] = React.useState(false);
  const [cost, setCost] = React.useState(currentCost?.toString() || '');
  const [isPending, setIsPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  if (!canEdit) {
    return (
      <span className="text-sm text-[var(--color-text-primary)]">
        {formatCurrency(currentCost)}
      </span>
    );
  }

  if (!isEditing) {
    return (
      <Button
        onClick={() => setIsEditing(true)}
        variant={currentCost ? 'ghost' : 'secondary'}
        size="xs"
        type="button"
        className={currentCost ? 'text-sm tabular-nums text-[var(--color-text-primary)]' : undefined}
        title="Fiyat gir — kaydedince otomatik onaylanır"
      >
        {currentCost ? formatCurrency(currentCost) : 'Fiyat gir'}
      </Button>
    );
  }

  const handleSave = async () => {
    const numCost = parseFloat(cost);
    if (isNaN(numCost) || numCost <= 0) {
      setError('Geçerli bir tutar gir');
      return;
    }

    setIsPending(true);
    setError(null);

    const result = await updateWorkItemCost(workItemId, numCost);

    setIsPending(false);

    if (result.success) {
      setIsEditing(false);
    } else {
      setError(result.error || 'Failed to update');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSave();
    } else if (e.key === 'Escape') {
      setIsEditing(false);
      setCost(currentCost?.toString() || '');
      setError(null);
    }
  };

  return (
    <div className="relative flex items-center gap-1">
      <Input
        ref={inputRef}
        type="number"
        value={cost}
        onChange={(e) => setCost(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={() => {
          if (!isPending) {
            setIsEditing(false);
            setCost(currentCost?.toString() || '');
          }
        }}
        disabled={isPending}
        className="w-24 text-right"
        placeholder="0"
      />
      <span className="text-xs text-[var(--color-text-muted)]">₺</span>
      {error && (
        <span className="absolute right-0 top-full mt-1 whitespace-nowrap text-xs text-[var(--color-error)]">
          {error}
        </span>
      )}
    </div>
  );
}
