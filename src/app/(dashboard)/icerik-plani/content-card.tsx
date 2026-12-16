'use client';

/** Panodaki tek kart. Tıklayınca detay açılır; telefonda "Taşı" menüsü çıkar. */

import { CalendarCheck, Clapperboard, FileText, MoveRight } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import { contentNo, kindLabel, moveTargets, speechDuration, stageLabel, type ContentStage } from '@/lib/content-board';
import { ContentTags } from './content-tags';
import { publishClass, shootClass, shortDay, waiting } from './content-format';
import type { BoardCard } from './content-queue.constants';

interface ContentCardProps {
  card: BoardCard;
  ownerName: string | null;
  today: string;
  onOpen?: () => void;
  /** Verilirse kartın altında "Taşı" menüsü görünür (telefon). */
  onMove?: (target: ContentStage) => void;
  className?: string;
}

export function ContentCard({ card, ownerName, today, onOpen, onMove, className }: ContentCardProps) {
  const wait = waiting(card, today);
  return (
    <article className={cn('rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] transition-colors hover:border-[var(--color-border-hover)]', className)}>
      <button type="button" onClick={onOpen} className="block w-full space-y-2 rounded-[var(--radius-md)] p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]">
        <span className="flex items-center justify-between gap-2 text-[11px]">
          <span className="min-w-0 truncate text-[var(--color-text-secondary)]">
            <span className="font-mono tabular-nums text-[var(--color-text-muted)]">{contentNo(card.content_no)}</span>
            {card.category && <> · {kindLabel(card.category)}</>}
          </span>
          {wait && <span className={cn('shrink-0 tabular-nums', wait.className)} title="Bu aşamada geçen süre">{wait.text}</span>}
        </span>
        <span className="line-clamp-3 text-sm font-medium leading-5 text-[var(--color-text-primary)]">{card.title}</span>
        <ContentTags card={card} />
        {(card.shoot_date || card.planned_date || card.words > 0 || ownerName) && (
          <span className="flex items-center justify-between gap-2 text-[11px] text-[var(--color-text-muted)]">
            <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              {card.shoot_date && (
                <span className={cn('inline-flex items-center gap-1', shootClass(card, today))} title="Çekim tarihi">
                  <Clapperboard className="h-3 w-3" /> {shortDay(card.shoot_date, today)}
                </span>
              )}
              {card.planned_date && (
                <span className={cn('inline-flex items-center gap-1', publishClass(card, today))} title="Planlanan yayın tarihi">
                  <CalendarCheck className="h-3 w-3" /> {shortDay(card.planned_date, today)}
                </span>
              )}
              {card.words > 0 && (
                <span className="inline-flex items-center gap-1" title={`${card.words} kelime`}>
                  <FileText className="h-3 w-3" /> {speechDuration(card.words)}
                </span>
              )}
            </span>
            {ownerName && <Avatar name={ownerName} size="sm" className="h-5 w-5 text-[9px]" />}
          </span>
        )}
      </button>
      {onMove && moveTargets(card).length > 0 && (
        <label className="relative flex items-center gap-2 border-t border-[var(--color-border)] px-3 py-2.5 text-xs text-[var(--color-text-secondary)]">
          <MoveRight className="h-3.5 w-3.5" /> Taşı
          <select
            value=""
            onChange={(e) => onMove(e.target.value as ContentStage)}
            aria-label={`${card.title}: aşamaya taşı`}
            className="absolute inset-0 w-full cursor-pointer opacity-0"
          >
            <option value="" disabled>Aşama seç</option>
            {moveTargets(card).map((s) => <option key={s} value={s}>{stageLabel(s)}</option>)}
          </select>
        </label>
      )}
    </article>
  );
}
