/**
 * 4 ana KPI — ekranın karar sayıları.
 *
 * Eksik veri varsa yüzde GÖSTERİLMEZ; kapsam değişikliğini düşüş gibi sunmak
 * yanıltır. Onun yerine kaç platformdan veri geldiği yazar.
 */

import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { DeltaMark } from '@/components/ui/trend';
import { compact, full, type Kpi } from './social-overview.constants';
import { Amount, MicroLabel } from './social-ui';

export function KpiCards({ kpis }: { kpis: Kpi[] }) {
  return (
    <div
      className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
    >
      {kpis.map((kpi) => <KpiCard key={kpi.key} kpi={kpi} />)}
    </div>
  );
}

function KpiCard({ kpi }: { kpi: Kpi }) {
  const positive = (kpi.delta ?? 0) >= 0;
  const Arrow = positive ? ArrowUpRight : ArrowDownRight;
  // Takipçi "kaç kişi" sorusudur — kısaltma bilgi kaybettirir.
  const fmtValue = kpi.key === 'followers' ? full : compact;

  return (
    <div className="surface-card p-4">
      <MicroLabel>{kpi.label}</MicroLabel>

      <div className="mt-2">
        <Amount tone={kpi.value == null ? 'var(--color-text-muted)' : undefined}>
          {kpi.value == null ? '—' : fmtValue(kpi.value)}
        </Amount>
      </div>

      <div className="mt-2 min-h-[16px]">
        {kpi.delta != null ? (
          <DeltaMark good={positive} icon={Arrow}>
            {positive ? '+' : '−'}{fmtValue(Math.abs(kpi.delta))}
            {kpi.percent != null && ` · %${Math.abs(kpi.percent)}`}
          </DeltaMark>
        ) : kpi.value != null ? (
          <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
            {kpi.partialMonth ? 'ay sürüyor · kıyas ay sonunda' : 'kıyas yok'}
          </span>
        ) : null}
      </div>

      {kpi.hasGaps && (
        <p className="mt-1 text-xs" style={{ color: 'var(--color-warning)' }}>
          {kpi.reporting}/{kpi.expected} platformdan veri
        </p>
      )}
    </div>
  );
}
