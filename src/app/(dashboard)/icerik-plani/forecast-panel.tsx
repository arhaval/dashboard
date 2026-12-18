'use client';

/**
 * "Tutar mı?": metin yazılırken canlı Reels tahmini ve gerekçeleri. Kural
 * `src/lib/content-forecast.ts`; isabeti İçerik Performansı → "Ne tutuyor?".
 */

import { useMemo } from 'react';
import { Check, Lightbulb, X } from 'lucide-react';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { InfoHint } from '@/components/ui/info-hint';
import { cn } from '@/lib/utils';
import {
  FORECAST_LABELS, FORECAST_MIN_WORDS, forecast,
  type ForecastLevel, type ForecastModel, type ForecastReason,
} from '@/lib/content-forecast';

const LEVEL_TONE: Record<ForecastLevel, BadgeTone> = { strong: 'success', medium: 'warning', risky: 'error' };

const REASON: Record<ForecastReason['tone'], { icon: typeof Check; className: string }> = {
  good: { icon: Check, className: 'text-[var(--color-success)]' },
  bad: { icon: X, className: 'text-[var(--color-error)]' },
  tip: { icon: Lightbulb, className: 'text-[var(--color-text-muted)]' },
};

const HINT = 'Yalnız metne bakar: konu, giriş cümlesi, uzunluk ve somut sayı. Görüntüyü ve kurguyu görmez; kesin değil, yön gösterir. İsabeti İçerik Performansı → Ne tutuyor? sekmesinde.';

export function ForecastPanel({ title, text, model }: { title: string; text: string; model: ForecastModel }) {
  const result = useMemo(() => forecast(title, text, model), [title, text, model]);

  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 py-2.5">
      <div className="flex items-center gap-2">
        <p className="text-xs font-semibold text-[var(--color-text-primary)]">Tutar mı?</p>
        <InfoHint text={HINT} />
        {result && <Badge size="sm" tone={LEVEL_TONE[result.level]}>{FORECAST_LABELS[result.level]}</Badge>}
      </div>
      {result ? (
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          {result.reasons.map((r) => {
            const { icon: Icon, className } = REASON[r.tone];
            return (
              <li key={r.text} className="flex items-center gap-1.5 text-xs text-[var(--color-text-secondary)]">
                <Icon className={cn('h-3.5 w-3.5 flex-shrink-0', className)} aria-hidden />{r.text}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-1 text-xs text-[var(--color-text-muted)]">En az {FORECAST_MIN_WORDS} kelime yazınca tahmin çıkar.</p>
      )}
    </div>
  );
}
