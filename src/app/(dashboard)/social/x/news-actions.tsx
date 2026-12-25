'use client';

import { useState } from 'react';
import { useActionTransition } from '@/hooks/use-action-transition';
import { useRouter } from 'next/navigation';
import { Check, Lightbulb, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { parseHeadline } from '@/lib/news-wire';
import { decideNews, moveNewsToPool } from './actions';
import type { NewsDecision, NewsItem } from '@/services/x-desk.service';

export const DECISION_LABELS: Record<NewsDecision, string> = { take: 'Girdik', skip: 'Girmedik' };

/** Ortak: işlemi çalıştır, hatayı göster, bitince listeyi tazele. */
export function useNewsAction() {
  const router = useRouter();
  const [pending, start] = useActionTransition();
  const [error, setError] = useState<string | null>(null);

  function run<T extends { error?: string }>(action: () => Promise<T>, onDone?: (r: T) => void) {
    setError(null);
    start(async () => {
      const r = await action();
      if (r.error) return setError(r.error);
      onDone?.(r);
      router.refresh();
    });
  }
  return { pending, error, run };
}

/**
 * "Girdik" / "Girmedik".
 *
 * Geçilen haber silinmez, işaretlenir: hafta sonunda nelerden kaçtığımız
 * görülsün. Seçili karara ikinci kez basmak kararı geri alır.
 */
export function NewsDecisionButtons({ news, onDecided }: {
  news: NewsItem;
  onDecided: (news: NewsItem, decision: NewsDecision | null) => void;
}) {
  const { pending, error, run } = useNewsAction();
  const decide = (d: NewsDecision) =>
    run(() => decideNews(news.id, d), (r) => onDecided(news, r.decision ?? null));

  return (
    <>
      <Button size="sm" disabled={pending} aria-pressed={news.decision === 'take'} onClick={() => decide('take')} data-autofocus>
        <Check className="h-4 w-4" aria-hidden />
        {news.decision === 'take' ? 'Girdik · geri al' : 'Girdik'}
      </Button>
      <Button size="sm" variant="secondary" disabled={pending} aria-pressed={news.decision === 'skip'} onClick={() => decide('skip')}>
        <X className="h-4 w-4" aria-hidden />
        {news.decision === 'skip' ? 'Girmedik · geri al' : 'Girmedik'}
      </Button>
      {error && <span role="alert" className="col-span-2 text-xs text-[var(--color-error)]">{error}</span>}
    </>
  );
}

/** Haberi kalıcı fikre çevirir: Fikir Havuzu'na geçer, orada oylanır. */
export function MoveToPoolButton({ ideaId }: { ideaId: string }) {
  const { pending, error, run } = useNewsAction();
  return (
    <>
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => moveNewsToPool(ideaId))}>
        <Lightbulb className="h-4 w-4" aria-hidden />
        {pending ? 'Alınıyor…' : 'Havuza al'}
      </Button>
      {error && <span role="alert" className="col-span-2 text-xs text-[var(--color-error)]">{error}</span>}
    </>
  );
}

/** Son karar yanlışlıkla verildiyse tek dokunuşla geri alınır. */
export function UndoBar({ news, decision, onUndone }: {
  news: NewsItem;
  decision: NewsDecision;
  onUndone: (id: string) => void;
}) {
  const { pending, error, run } = useNewsAction();
  return (
    <div role="status" className="flex flex-shrink-0 items-center gap-3 border-b border-[var(--color-border)] bg-[var(--color-bg-tertiary)] px-4 py-1.5 text-xs text-[var(--color-text-secondary)]">
      <span className="min-w-0 flex-1 truncate">
        {error ?? <>{DECISION_LABELS[decision]}: {parseHeadline(news.title).text}</>}
      </span>
      {/* Aynı karara ikinci basış kararı kaldırır (decideNews). */}
      <Button size="xs" variant="ghost" disabled={pending} onClick={() => run(() => decideNews(news.id, decision), () => onUndone(news.id))}>
        Geri al
      </Button>
    </div>
  );
}
