'use client';

/** Metin havuzu: kaç hazır metin var, kaçı stok / stüdyo / hibrit. Dokununca o metinler listelenir. */

import { cn } from '@/lib/utils';
import { SHOOT_OPTIONS, SHOOT_UNSET, type TextPool } from '@/lib/content-board';

export function TextPoolBar({ pool, onPick }: { pool: TextPool; onPick: (shoot: string) => void }) {
  const parts = [
    { label: 'Hazır metin', value: '', count: pool.total, strong: true },
    ...SHOOT_OPTIONS.map((o) => ({ label: o.label, value: o.value as string, count: pool[o.value], strong: false })),
    ...(pool.unset > 0 ? [{ label: 'Türü seçilmemiş', value: SHOOT_UNSET, count: pool.unset, strong: false }] : []),
  ];
  return (
    <div className="flex overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)]">
      {parts.map((p, i) => (
        <button key={p.label} type="button" onClick={() => onPick(p.value)} disabled={p.count === 0}
          title={p.count > 0 ? `${p.label}: listele` : undefined}
          className={cn('flex min-w-fit flex-1 items-baseline gap-2 px-4 py-2.5 text-left transition-colors enabled:hover:bg-[var(--color-bg-tertiary)]',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-accent)]',
            i > 0 && 'border-l border-[var(--color-border)]')}>
          <span className={cn('font-mono font-semibold tabular-nums', p.strong ? 'text-lg' : 'text-sm',
            p.count === 0 ? 'text-[var(--color-text-muted)]' : 'text-[var(--color-text-primary)]')}>{p.count}</span>
          <span className="whitespace-nowrap text-xs text-[var(--color-text-secondary)]">{p.label}</span>
        </button>
      ))}
    </div>
  );
}
