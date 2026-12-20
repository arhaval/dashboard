'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { decideNews, moveNewsToPool } from './actions';
import type { NewsDecision } from '@/services/x-desk.service';

/**
 * "Gireceğim" / "Geçiyoruz".
 *
 * Kararın asıl değeri sonradan: hafta sonunda nelerden kaçtığımızı ve neleri
 * girdiğimizi görmek. Geçilen haber silinmez, işaretlenir.
 *
 * Seçili karara ikinci kez basmak kararı geri alır — yanlışlıkla basılan
 * düğmenin başka dönüşü olmasın.
 */
export function NewsDecisionButtons({
  ideaId,
  decision,
}: {
  ideaId: string;
  decision: NewsDecision | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [secili, setSecili] = useState<NewsDecision | null>(decision);
  const [error, setError] = useState<string | null>(null);

  function bas(karar: NewsDecision) {
    setError(null);
    start(async () => {
      const r = await decideNews(ideaId, karar);
      if (r.error) setError(r.error);
      else {
        setSecili(r.decision ?? null);
        router.refresh();
      }
    });
  }

  return (
    <span className="inline-flex flex-col items-end">
      <span className="inline-flex items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={pending}
          onClick={() => bas('take')}
          aria-pressed={secili === 'take'}
          className={cn(secili === 'take' && 'text-[var(--color-success)]')}
        >
          <Check className="h-3.5 w-3.5" aria-hidden />
          Gireceğim
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={pending}
          onClick={() => bas('skip')}
          aria-pressed={secili === 'skip'}
          className={cn(secili === 'skip' && 'text-[var(--color-text-muted)]')}
        >
          <X className="h-3.5 w-3.5" aria-hidden />
          Geçiyoruz
        </Button>
      </span>
      {error && <span className="mt-1 text-xs text-[var(--color-error)]">{error}</span>}
    </span>
  );
}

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
