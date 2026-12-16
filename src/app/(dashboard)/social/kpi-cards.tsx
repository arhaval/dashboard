/**
 * 4 ana KPI — ekranın karar sayıları.
 *
 * Eksik veri varsa yüzde GÖSTERİLMEZ; kapsam değişikliğini düşüş gibi sunmak
 * yanıltır. Onun yerine kaç platformdan veri geldiği yazar.
 */

import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { KpiCard } from '@/components/ui/kpi-card';
import { DeltaMark } from '@/components/ui/trend';
import { compact, full, type Kpi } from './social-overview.constants';

export function KpiCards({ kpis }: { kpis: Kpi[] }) {
  return (
    <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
      {kpis.map((kpi) => <SocialKpi key={kpi.key} kpi={kpi} />)}
    </div>
  );
}

/** Değişimin yanındaki açıklama: kapsam eksikse o söylenir, kıyas yoksa nedeni. */
function hintOf(kpi: Kpi): React.ReactNode {
  if (kpi.hasGaps) return <span className="text-[var(--color-warning)]">{kpi.reporting}/{kpi.expected} platformdan veri</span>;
  if (kpi.delta != null) return 'geçen aya göre';
  if (kpi.value == null) return 'veri girilmedi';
  return kpi.partialMonth ? 'ay sürüyor · kıyas ay sonunda' : 'kıyas yok';
}

function SocialKpi({ kpi }: { kpi: Kpi }) {
  const positive = (kpi.delta ?? 0) >= 0;
  // Takipçi "kaç kişi" sorusudur — kısaltma bilgi kaybettirir.
  const fmtValue = kpi.key === 'followers' ? full : compact;

  return (
    <KpiCard
      label={kpi.label}
      info={`${kpi.expected} platformun toplamı; bu ay ${kpi.reporting} tanesinden veri geldi`}
      value={kpi.value == null ? '—' : fmtValue(kpi.value)}
      delta={kpi.delta != null && (
        <DeltaMark good={positive} icon={positive ? ArrowUpRight : ArrowDownRight}>
          {positive ? '+' : '−'}{fmtValue(Math.abs(kpi.delta))}{kpi.percent != null && ` · %${Math.abs(kpi.percent)}`}
        </DeltaMark>
      )}
      hint={hintOf(kpi)}
    />
  );
}
