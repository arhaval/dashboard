'use client';

/**
 * Confirm Dialog Component
 * Simple modal for delete confirmations
 */

import { useState } from 'react';
import { useActionTransition } from '@/hooks/use-action-transition';
import { tr } from '@/lib/i18n';
import { Button } from './button';
import { Dialog } from './dialog';

interface ConfirmDialogProps {
  trigger: React.ReactNode;
  title?: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => Promise<{ success: boolean; error?: string }>;
  onSuccess?: () => void;
}

export function ConfirmDialog({
  trigger,
  title = tr.confirm.deleteTitle,
  description = tr.confirm.deleteDescription,
  confirmText = tr.confirm.yes,
  cancelText = tr.confirm.no,
  onConfirm,
  onSuccess,
}: ConfirmDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useActionTransition();
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = () => {
    setError(null);
    startTransition(async () => {
      const result = await onConfirm();
      if (result.success) {
        setIsOpen(false);
        onSuccess?.();
      } else {
        setError(result.error || tr.messages.error.generic);
      }
    });
  };

  return (
    <>
      {/* Trigger */}
      <div onClick={() => setIsOpen(true)}>{trigger}</div>

      <Dialog open={isOpen} onClose={() => !isPending && setIsOpen(false)} title={title} className="sm:max-w-sm">
        <p className="text-sm text-[var(--color-text-secondary)]">{description}</p>
        {error && <p className="mt-3 text-sm text-[var(--color-error)]">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setIsOpen(false)} disabled={isPending}>{cancelText}</Button>
          <Button variant="destructive" onClick={handleConfirm} disabled={isPending}>
            {isPending ? 'Siliniyor...' : confirmText}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
