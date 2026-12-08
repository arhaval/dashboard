import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Yükseliş / düşüş göstergesi.
 *
 * Panelde her sayı tek başına duruyordu: 12 içerik iyi mi kötü mü, bakan
 * bilmiyordu. Bir sayı ancak bir öncekiyle yan yana konunca anlam taşır.
 *
 * Renk ARTIŞA değil, İYİYE göre: giderin artması yeşil olmamalı. Bu yüzden
 * `goodWhen` var ve varsayılanı "yukarısı iyi".
 */

export type TrendDirection = 'up' | 'down' | 'flat';

/**
 * Yüzde değişim. Önceki dönem sıfırsa yüzde hesaplanamaz — "+%100" yazmak
 * uydurma olurdu, null döner ve gösterge "yeni" der.
 */
export function pctChange(now: number, prev: number): number | null {
  if (!Number.isFinite(now) || !Number.isFinite(prev)) return null;
  if (prev === 0) return null;
  return Math.round(((now - prev) / Math.abs(prev)) * 100);
}

export function directionOf(change: number | null): TrendDirection {
  if (change === null || change === 0) return 'flat';
  return change > 0 ? 'up' : 'down';
}

/** Yön iyi mi: `goodWhen` "up" ise yükseliş iyi, "down" ise düşüş iyi. */
export function isGood(direction: TrendDirection, goodWhen: 'up' | 'down'): boolean | null {
  if (direction === 'flat') return null;
  return direction === goodWhen;
}

export function Trend({
  change,
  goodWhen = 'up',
  /** Önceki dönem yoksa bunun yerine yazılır. */
  emptyLabel = 'yeni',
  className,
}: {
  change: number | null;
  goodWhen?: 'up' | 'down';
  emptyLabel?: string;
  className?: string;
}) {
  const direction = directionOf(change);
  const good = isGood(direction, goodWhen);

  const color =
    good === null ? 'var(--color-text-muted)'
    : good ? 'var(--color-success)'
    : 'var(--color-error)';

  const Icon = direction === 'up' ? ArrowUpRight : direction === 'down' ? ArrowDownRight : Minus;

  return (
    <span
      className={cn('text-mono inline-flex items-center gap-0.5 text-xs font-semibold tabular-nums', className)}
      style={{ color }}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {change === null ? emptyLabel : `${Math.abs(change)}%`}
    </span>
  );
}
