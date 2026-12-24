'use client';

/** Bir serinin haftalık fikirleri: biri seçilir, metni ve görseli altında açılır. */

import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FilterChip } from '@/components/ui/filter-chip';
import type { SeriesIdea } from '@/lib/x-series';
import type { SeriesResult } from '@/services/x-desk.service';
import { decideSeries } from './actions';
import { DraftTweet } from './draft-tweet';
import { KarneCard } from './karne-card';
import { useNewsAction } from './news-actions';

export function SeriesColumn({ title, about, ideas, picked, empty }: {
  title: string;
  about: string;
  ideas: SeriesIdea[];
  /** Bu hafta seçilen; varken yeni fikir isteğe bağlı açılır. */
  picked: SeriesResult | null;
  empty: string;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const { pending, error, run } = useNewsAction();
  const idea = ideas.find((i) => i.key === selected) ?? ideas[0];
  const showIdeas = !picked || more;

  return (
    <section className="min-w-0 px-4 py-4" aria-label={title}>
      <h4 className="text-sm text-[var(--color-text-primary)]">{title} <span className="text-[13px] text-[var(--color-text-muted)]">· {about}</span></h4>

      {picked && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px] text-[var(--color-text-secondary)]">
          <Check className="h-4 w-4 text-[var(--color-success)]" aria-hidden />
          <span className="min-w-0 flex-1">Bu hafta: {picked.title}</span>
          {picked.tweets.length === 0 && (
            <Button size="xs" variant="ghost" disabled={pending} onClick={() => run(() => decideSeries(picked, null))}>Geri al</Button>
          )}
          <Button size="xs" variant="ghost" aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Fikirleri gizle' : 'Başka fikir'}</Button>
        </div>
      )}
      {picked && !more && <div className="mt-3"><DraftTweet text={picked.tweet} /></div>}

      {showIdeas && !idea && <p className="mt-3 text-sm text-[var(--color-text-muted)]">{empty}</p>}
      {showIdeas && idea && (
        <>
          <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={`${title} fikirleri`}>
            {ideas.map((i) => <FilterChip key={i.key} active={i.key === idea.key} onClick={() => setSelected(i.key)}>{i.title}</FilterChip>)}
          </div>
          <div className="mt-3"><DraftTweet text={idea.tweet} /></div>
          {idea.card && <KarneCard key={idea.key} card={idea.card} />}
          <ul className="mt-3 space-y-1 text-xs leading-relaxed text-[var(--color-text-muted)]">
            {idea.notes.map((n) => <li key={n}>{n}</li>)}
          </ul>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => decideSeries(idea, 'take'), () => setMore(false))}>
              <Check className="h-4 w-4" aria-hidden /> Bunu atacağım
            </Button>
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => decideSeries(idea, 'skip'))}>
              <X className="h-4 w-4" aria-hidden /> Bir daha gösterme
            </Button>
          </div>
        </>
      )}
      {error && <p role="alert" className="mt-2 text-xs text-[var(--color-error)]">{error}</p>}
    </section>
  );
}
