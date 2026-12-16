/** Yayınlanmış kartın platformları: bağlantı ve yayın tarihi. */

import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { todayTR, trDayOf } from '@/lib/utils/dates';
import { shortDay } from './content-format';
import { PLATFORM_LABELS, type ContentQueueItem, type PublicationInput } from './content-queue.constants';

export function PublicationList({ card, publications, onEdit }: { card: ContentQueueItem; publications: PublicationInput[]; onEdit?: () => void }) {
  const today = todayTR();
  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--color-border)]">
      <div className="flex items-center justify-between gap-2 border-b border-[var(--color-border)] px-3 py-2">
        <p className="text-xs font-semibold text-[var(--color-text-primary)]">Yayınlar</p>
        {onEdit && <Button variant="ghost" size="sm" onClick={onEdit}>Düzelt</Button>}
      </div>
      <ul className="divide-y divide-[var(--color-border)]">
        {publications.map((p) => (
          <li key={p.platform} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
            {p.url ? (
              <a href={p.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[var(--color-accent-light)] hover:underline">
                {PLATFORM_LABELS[p.platform]} <ExternalLink className="h-3 w-3" />
              </a>
            ) : <span className="text-[var(--color-text-secondary)]">{PLATFORM_LABELS[p.platform]}</span>}
            <span className="text-[var(--color-text-muted)]">{shortDay(p.published_at ? trDayOf(p.published_at) : card.published_date, today)}</span>
          </li>
        ))}
        {publications.length === 0 && <li className="px-3 py-3 text-xs text-[var(--color-text-muted)]">Platform kaydı yok.</li>}
      </ul>
    </div>
  );
}
