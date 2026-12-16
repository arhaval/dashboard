import { cn } from '@/lib/utils';

export type TickTone = 'success' | 'warning' | 'error' | 'info' | 'muted';

const TONE: Record<TickTone, string> = {
  success: 'var(--color-accent)',
  warning: 'var(--color-warning)',
  error: 'var(--color-error)',
  info: 'var(--color-info)',
  muted: 'var(--color-text-muted)',
};

/** Çentikli ölçek: satır listelerinde ilerleme. Renk durumu söyler, `mark` olması gereken yeri. */
export function TickMeter({ pct, tone = 'success', mark, label, className }: {
  pct: number; tone?: TickTone; mark?: { pct: number; title: string }; label: string; className?: string;
}) {
  const width = Math.max(0, Math.min(100, pct));
  return (
    <div className={cn('relative', className)} role="img" aria-label={`${label}: %${Math.round(pct)}`}>
      <div className="tick-meter" style={{ '--pct': `${width}%`, '--tone': TONE[tone] } as React.CSSProperties} />
      {mark && <span title={mark.title} className="absolute -bottom-1 -top-1 w-0.5 rounded-full bg-[var(--color-text-primary)]" style={{ left: `${Math.min(mark.pct, 99)}%` }} />}
    </div>
  );
}
