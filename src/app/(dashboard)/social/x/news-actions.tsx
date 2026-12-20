'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { moveNewsToPool } from './actions';

/**
 * "Havuza al" — haberi kalıcı fikre çevirir.
 *
 * Masadaki haber birkaç günde değerini yitiriyor; saklanmaya değer biri
 * çıkarsa Fikir Havuzu'na geçer ve orada oylanır.
 */
export function MoveToPoolButton({ ideaId }: { ideaId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <span className="inline-flex flex-col items-end">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={pending}
        onClick={() => {
          setError(null);
          start(async () => {
            const r = await moveNewsToPool(ideaId);
            if (r.error) setError(r.error);
            else router.refresh();
          });
        }}
      >
        {pending ? 'Alınıyor…' : 'Havuza al'}
      </Button>
      {error && <span className="mt-1 text-xs text-[var(--color-error)]">{error}</span>}
    </span>
  );
}
