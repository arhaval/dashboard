/**
 * "Bu haftanın konuları": açık fikirlerden, kendi izlenme geçmişimize göre
 * en güçlü beşi. Sıralama `src/lib/topic-suggest.ts`'te; burada yalnız gösterim.
 */

import { Panel, PanelEmpty, PanelHeader } from '@/components/ui/panel';
import type { TopicSuggestion } from '@/lib/topic-suggest';
import { TopicActions } from './topic-actions';

interface WeeklyTopicsProps {
  picks: TopicSuggestion[];
  weak: TopicSuggestion[];
  isAdmin: boolean;
}

export function WeeklyTopics({ picks, weak, isAdmin }: WeeklyTopicsProps) {
  return (
    <Panel className="mb-6">
      <PanelHeader
        title="Bu haftanın konuları"
        count={picks.length}
        hint="Açık fikirler, son bir yılda benzer içeriklerin izlenmesine göre sıralı. Her konudan bir fikir."
      />
      {picks.length === 0 ? (
        <PanelEmpty>Önerilecek açık fikir yok. Fikir ekledikçe burası dolar.</PanelEmpty>
      ) : (
        <ol className="divide-y divide-[var(--color-border)]">
          {picks.map((s, i) => (
            <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="w-5 shrink-0 text-sm tabular-nums text-[var(--color-text-muted)]">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-[var(--color-text-primary)]">{s.title}</p>
                <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">{s.reason}</p>
              </div>
              {isAdmin && <TopicActions ideaId={s.id} />}
            </li>
          ))}
        </ol>
      )}
      {weak.length > 0 && (
        <p className="border-t border-[var(--color-border)] px-4 py-3 text-xs text-[var(--color-text-muted)]">
          Dikkat, geçmişte zayıf kalan konu: {weak.map((w) => `"${w.title}"`).join(', ')}. {weak[0].reason}
        </p>
      )}
    </Panel>
  );
}
