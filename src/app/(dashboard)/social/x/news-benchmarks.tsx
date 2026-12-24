/** Grok'un gerekçesindeki sayıların kendi tweet'lerimizdeki karşılığı. */

import { Check, ChevronRight } from 'lucide-react';
import { verifyClaims, type Benchmark } from '@/lib/x-benchmarks';

export function NewsBenchmarks({ reason, benchmarks }: { reason: string; benchmarks: Benchmark[] }) {
  if (benchmarks.length === 0) return null;
  const matches = verifyClaims(reason, benchmarks);

  return (
    <details className="group mt-2">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] [&::-webkit-details-marker]:hidden">
        <ChevronRight className="h-3.5 w-3.5 transition-transform group-open:rotate-90" aria-hidden />
        Bizim verimiz{matches.length > 0 && ` · ${matches.map((m) => m.text).join(', ')} doğrulandı`}
      </summary>
      <ul className="mt-2 max-w-sm space-y-1.5">
        {benchmarks.map((b) => (
          <li key={b.key} className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
            <span className="min-w-0 flex-1 truncate">{b.label} <span className="opacity-70">({b.count} tweet)</span></span>
            {matches.some((m) => m.benchmark.key === b.key) && (
              <Check className="h-3.5 w-3.5 text-[var(--color-success)]" aria-label="Grok'un verdiği sayıyla örtüşüyor" />
            )}
            <span className="tabular-nums text-[var(--color-text-primary)]">{b.median.toLocaleString('tr-TR')}</span>
          </li>
        ))}
      </ul>
      <p className="mt-1.5 text-xs text-[var(--color-text-muted)]">Tweet başına ortanca görüntülenme.</p>
    </details>
  );
}
