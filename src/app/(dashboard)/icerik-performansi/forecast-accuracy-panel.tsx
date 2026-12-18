/**
 * "Tutar mı?" tahmininin isabeti: her Reels yalnız kendisinden önceki
 * Reels'lerle tahmin edilip gerçek sonucuyla karşılaştırılır
 * (`forecastAccuracy`, src/lib/content-forecast.ts). Yeni Reels geldikçe güncellenir.
 */

import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Panel, PanelEmpty, PanelHeader } from '@/components/ui/panel';
import { FORECAST_LABELS, type ForecastAccuracy, type ForecastLevel } from '@/lib/content-forecast';

const TONE: Record<ForecastLevel, BadgeTone> = { strong: 'success', medium: 'warning', risky: 'error' };

export function ForecastAccuracyPanel({ data }: { data: ForecastAccuracy | null }) {
  return (
    <Panel>
      <PanelHeader title="Tutar mı? tahmininin isabeti" hint="Kartta çıkan tahmin geçmiş Reels'lerde ne kadar doğru çıktı" />
      {data ? (
        <>
          <ul className="divide-y divide-[var(--color-border)]">
            {data.rows.map((r) => (
              <li key={r.level} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm">
                <span className="min-w-0 flex-1"><Badge size="sm" tone={TONE[r.level]}>{FORECAST_LABELS[r.level]}</Badge></span>
                <span className="tabular-nums text-[var(--color-text-secondary)]">{r.count} Reels</span>
                <span className="tabular-nums text-[var(--color-text-primary)]">%{r.worked} tuttu</span>
                <span className="tabular-nums text-[var(--color-text-muted)]">%{r.failed} tutmadı</span>
              </li>
            ))}
          </ul>
          <p className="border-t border-[var(--color-border)] px-4 py-2.5 text-xs text-[var(--color-text-muted)]">
            {data.tested} Reels&apos;te sınandı; her biri yalnız kendisinden önceki videolarla tahmin edildi. Tahmin olmasaydı tutma oranı %{data.baseWorked}. &quot;Tuttu&quot;: Reels ortancasının 1,2 katı ve üstü.
          </p>
        </>
      ) : <PanelEmpty>Sınamak için yeterli yazıya dökülmüş Reels yok.</PanelEmpty>}
    </Panel>
  );
}
