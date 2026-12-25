'use client';

/**
 * Alacak satırı aksiyonları — iki adımlı satır içi onay (yanlışlıkla
 * tıklanınca deftere gelir yazılmasın). Tüm alacak türleri aynı düğmeyi
 * kullanır; sadece çağrılan action değişir.
 */

import * as React from 'react';
import { useActionTransition } from '@/hooks/use-action-transition';
import { useRouter } from 'next/navigation';
import { Check } from 'lucide-react';
import {
  collectClientMonthAction,
  markSponsorDueAction,
  markExpectedIncomeAction,
  markPlannedExpenseAction,
  cancelExpectedIncomeAction,
  cancelPlannedExpenseAction,
} from './actions';
import { Button } from '@/components/ui/button';

type Result = { success: boolean; error?: string };

function ConfirmAction({
  label,
  confirmLabel,
  run,
  variant = 'primary',
}: {
  label: string;
  confirmLabel: string;
  run: () => Promise<Result>;
  variant?: 'primary' | 'ghost';
}) {
  const router = useRouter();
  const [armed, setArmed] = React.useState(false);
  const [pending, startTransition] = useActionTransition();
  const [error, setError] = React.useState<string | null>(null);

  if (!armed) {
    return (
      <Button type="button" onClick={() => setArmed(true)} variant={variant === 'primary' ? 'secondary' : 'ghost'} size="xs">{label}</Button>
    );
  }

  return (
    <span className="inline-flex items-center gap-1">
      <Button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const res = await run();
            if (!res.success) {
              setError(res.error ?? 'İşlem başarısız');
              return;
            }
            setArmed(false);
            router.refresh();
          })
        }
        variant="default" size="xs"
      >
        <Check className="h-3.5 w-3.5" />
        {pending ? 'Kaydediliyor…' : confirmLabel}
      </Button>
      <Button type="button" onClick={() => setArmed(false)} variant="ghost" size="xs">
        Vazgeç
      </Button>
      {error && <span className="text-[11px] text-[var(--color-error)]">{error}</span>}
    </span>
  );
}

export function CollectClientButton({ clientId, month, amount }: { clientId: string; month: string; amount: number }) {
  return (
    <ConfirmAction
      label="Tahsil edildi"
      confirmLabel="Gelir olarak yaz"
      run={() => collectClientMonthAction({ clientId, month, amount })}
    />
  );
}

export function SponsorDueButtons({ paymentId }: { paymentId: string }) {
  return (
    <span className="inline-flex flex-wrap items-center justify-end gap-1">
      <ConfirmAction label="Tahsil edildi" confirmLabel="Gelir olarak yaz" run={() => markSponsorDueAction(paymentId, true)} />
      <ConfirmAction
        label="Zaten girildi"
        confirmLabel="Sadece işaretle"
        variant="ghost"
        run={() => markSponsorDueAction(paymentId, false)}
      />
    </span>
  );
}

export function ExpectedIncomeButton({ id }: { id: string }) {
  return (
    <span className="inline-flex flex-wrap items-center justify-end gap-1">
      <ConfirmAction label="Tahsil edildi" confirmLabel="Gelir olarak yaz" run={() => markExpectedIncomeAction(id)} />
      <ConfirmAction label="İptal" confirmLabel="Evet, iptal et" variant="ghost" run={() => cancelExpectedIncomeAction(id)} />
    </span>
  );
}

export function PlannedExpenseButtons({ id }: { id: string }) {
  return (
    <span className="inline-flex flex-wrap items-center justify-end gap-1">
      <ConfirmAction label="Ödendi" confirmLabel="Gider olarak yaz" run={() => markPlannedExpenseAction(id)} />
      <ConfirmAction label="İptal" confirmLabel="Evet, iptal et" variant="ghost" run={() => cancelPlannedExpenseAction(id)} />
    </span>
  );
}
