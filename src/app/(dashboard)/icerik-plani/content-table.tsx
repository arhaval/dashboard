'use client';

/** Liste görünümü: hangi iş hangi adımda, kimde, ne kadar bekliyor. Arşiv de bu tabloyu kullanır. */

import { DeleteButton } from '@/components/ui/delete-button';
import { cn } from '@/lib/utils';
import { contentNo, kindLabel, stageLabel } from '@/lib/content-board';
import { ContentTags, StageDot } from './content-tags';
import { publishClass, shootClass, shortDay, waiting } from './content-format';
import { PLATFORM_LABELS, type BoardCard } from './content-queue.constants';
import { deleteContent } from './queue-actions';

interface ContentTableProps {
  cards: BoardCard[];
  nameOf: (id: string | null) => string | null;
  today: string;
  canEdit: boolean;
  onOpen: (id: string) => void;
  /** Arşiv: aşama/bekleme yerine platform ve yayın günü. */
  archive?: boolean;
  emptyText: string;
}

const TH = 'px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]';
const TD = 'whitespace-nowrap px-4 py-3 text-xs text-[var(--color-text-secondary)]';

export function ContentTable({ cards, nameOf, today, canEdit, onOpen, archive = false, emptyText }: ContentTableProps) {
  if (cards.length === 0) {
    return <p className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-4 py-12 text-center text-sm text-[var(--color-text-muted)]">{emptyText}</p>;
  }
  const headers = archive
    ? ['İçerik', 'Tür', 'Yayınlandığı platformlar', 'Seslendiren', 'Kurgulayan', 'Yayın tarihi']
    : ['İçerik', 'Tür', 'Aşama', 'Sorumlu', 'Bekleme', 'Çekim', 'Yayın'];

  return (
    <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--color-border)]">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg-tertiary)]">
            {headers.map((h) => <th key={h} scope="col" className={TH}>{h}</th>)}
            {canEdit && <th scope="col" className={TH}><span className="sr-only">İşlem</span></th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--color-border)]">
          {cards.map((card) => {
            const wait = waiting(card, today);
            return (
              <tr key={card.id} onClick={() => onOpen(card.id)}
                className="cursor-pointer odd:bg-[var(--color-bg-secondary)] even:bg-[var(--color-surface-sunken)] hover:bg-[var(--color-bg-tertiary)]">
                <td className="min-w-64 max-w-md px-4 py-3">
                  <button type="button" onClick={(e) => { e.stopPropagation(); onOpen(card.id); }}
                    className="mb-1.5 block text-left font-medium text-[var(--color-text-primary)] hover:underline">
                    <span className="mr-2 font-mono text-xs font-normal text-[var(--color-text-muted)]">{contentNo(card.content_no)}</span>
                    {card.title}
                  </button>
                  <ContentTags card={card} />
                </td>
                <td className={TD}>{kindLabel(card.category) ?? '—'}</td>
                {archive ? (
                  <>
                    <td className={TD}>{card.platforms.map((p) => PLATFORM_LABELS[p]).join(', ') || '—'}</td>
                    <td className={TD}>{nameOf(card.voiced_by) ?? '—'}</td>
                    <td className={TD}>{nameOf(card.edited_by) ?? '—'}</td>
                    <td className={TD}>{shortDay(card.published_date, today)}</td>
                  </>
                ) : (
                  <>
                    <td className={TD}><span className="inline-flex items-center gap-2"><StageDot stage={card.stage} />{stageLabel(card.stage)}</span></td>
                    <td className={TD}>{nameOf(card.owner_id) ?? '—'}</td>
                    <td className={cn(TD, wait?.className)}>{wait?.text ?? '—'}</td>
                    <td className={cn(TD, shootClass(card, today))}>{shortDay(card.shoot_date, today)}</td>
                    <td className={cn(TD, publishClass(card, today))}>{shortDay(card.planned_date ?? card.published_date, today)}</td>
                  </>
                )}
                {canEdit && (
                  <td className="px-2 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                    <DeleteButton onDelete={() => deleteContent(card.id)}
                      description={archive
                        ? 'İçerik, yayın kayıtları ve ölçüm geçmişi silinir. Ücret kayıtları kalır. Geri alınamaz.'
                        : 'İçerik, metni ve önceki sürümleri silinir. Geri alınamaz.'} />
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
