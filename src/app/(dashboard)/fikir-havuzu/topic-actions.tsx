'use client';

/** Önerilen konunun iki adımı: panoya aktar (kart olur) ya da doğrudan metin yaz. */

import { useState } from 'react';
import { useActionTransition } from '@/hooks/use-action-transition';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Sparkles } from 'lucide-react';
import { Button, buttonClass } from '@/components/ui/button';
import { approveIdea } from './actions';

export function TopicActions({ ideaId }: { ideaId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useActionTransition();
  const [error, setError] = useState<string | null>(null);

  const toBoard = () =>
    startTransition(async () => {
      const res = await approveIdea(ideaId);
      if (res.error) setError(res.error);
      else router.refresh();
    });

  return (
    <div className="flex shrink-0 items-center gap-2">
      {error && <span className="text-xs text-[var(--color-error)]">{error}</span>}
      <Link href={`/motor?fikir=${ideaId}`} className={buttonClass({ variant: 'secondary', size: 'sm' })}>
        <Sparkles className="h-3.5 w-3.5" /> Metin yaz
      </Link>
      <Button size="sm" variant="secondary" onClick={toBoard} disabled={isPending}>
        <ArrowRight className="h-3.5 w-3.5" /> {isPending ? 'Aktarılıyor…' : 'Panoya aktar'}
      </Button>
    </div>
  );
}
