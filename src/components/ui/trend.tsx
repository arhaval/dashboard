import { ArrowDownRight, ArrowUpRight, Minus, type LucideIcon } from 'lucide-react';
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

  const Icon = direction === 'up' ? ArrowUpRight : direction === 'down' ? ArrowDownRight : Minus;

  return <DeltaMark good={good} icon={Icon} className={className}>{change === null ? emptyLabel : `${change > 0 ? '+' : ''}${change}%`}</DeltaMark>;
}

/** Değişim işareti: dolu küçük kutuda ok + renkli değer. Renk iyiye/kötüye göredir. */
export function DeltaMark({ good, icon: Icon, children, className }: {
  good: boolean | null; icon: LucideIcon; children: React.ReactNode; className?: string;
}) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs tabular-nums',
      good === null ? 'text-[var(--color-text-muted)]' : good ? 'text-[var(--color-success)]' : 'text-[var(--color-error)]', className)}>
      <span className={cn('flex h-[15px] w-[15px] flex-shrink-0 items-center justify-center rounded-[4px]',
        good === null ? 'bg-[var(--color-bg-tertiary)]' : good ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]' : 'bg-[var(--color-error-solid)] text-white')}>
        <Icon className="h-3 w-3" strokeWidth={2.6} aria-hidden="true" />
      </span>
      {children}
    </span>
  );
}
