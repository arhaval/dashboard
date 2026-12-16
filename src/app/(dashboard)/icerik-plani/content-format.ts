/** Kart ve listede ortak tarih / bekleme yazımı. */

import { isShootOverdue, shouldProgress } from '@/lib/content-board';
import { daysWaiting, isOverdue, staleLevel, type BoardCard } from './content-queue.constants';

const MONTHS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

/** "2026-12-17" → "17 Ara" (başka yılsa "17 Ara 2025") */
export function shortDay(day: string | null, today: string): string {
  if (!day) return '—';
  const [y, m, d] = day.split('-');
  return `${Number(d)} ${MONTHS[Number(m) - 1]}${y === today.slice(0, 4) ? '' : ` ${y}`}`;
}

const TONE = { OK: 'text-[var(--color-text-muted)]', WARN: 'text-[var(--color-warning)]', LATE: 'text-[var(--color-error)]' } as const;

/** Aşamada geçen süre; beklemenin normal olduğu yerde renklenmez. */
export function waiting(card: BoardCard, today: string): { text: string; className: string } | null {
  if (card.stage === 'YAYINLANDI') return null;
  const days = daysWaiting(card.stage_changed_at);
  if (days === null) return null;
  return {
    text: days === 0 ? 'bugün' : `${days} gün`,
    className: TONE[shouldProgress(card, today) ? staleLevel(days) : 'OK'],
  };
}

export const publishClass = (card: BoardCard, today: string) => (isOverdue(card.planned_date, card.stage, today) ? TONE.LATE : TONE.OK);
export const shootClass = (card: BoardCard, today: string) => (isShootOverdue(card, today) ? TONE.LATE : TONE.OK);
