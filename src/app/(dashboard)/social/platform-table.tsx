/**
 * Bütün platformlar TEK tabloda — aynı sayı başka hiçbir yerde tekrarlanmaz.
 *
 * Kart içinde, satırlar hafif dönüşümlü tonda.
 *
 * Renk disiplini: platform rengi küçük bir nokta; sayılar tabular-nums
 * olduğu için sütunlar hizalı okunuyor.
 */

import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { DeltaMark } from '@/components/ui/trend';
import { compact, type PlatformRow, type RowStatus } from './social-overview.constants';
import { Figure, PlatformTag, Section } from './social-ui';

const STATUS_META: Record<RowStatus, { label: string; color: string }> = {
  UP: { label: 'Yükseliyor', color: 'var(--color-success)' },
  DOWN: { label: 'Düşüyor', color: 'var(--color-error)' },
  FLAT: { label: 'Yatay', color: 'var(--color-text-muted)' },
  MISSING: { label: 'Veri eksik', color: 'var(--color-warning)' },
};

export function PlatformTable({ rows }: { rows: PlatformRow[] }) {
  return (
    <Section title="Platformlar" flush>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse" style={{ minWidth: 560 }}>
          <thead>
            <tr>
              <Th>Platform</Th>
              <Th align="right">Takipçi</Th>
              <Th align="right">Değişim</Th>
              <Th align="right">Görüntülenme</Th>
              <Th align="right">Etkileşim</Th>
              <Th align="right" last>Durum</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const status = STATUS_META[r.status];
              const dim = r.status === 'MISSING';
              return (
                <tr key={r.platform} className="border-t border-[var(--color-border)] even:bg-[var(--color-table-row-even)]">
                  <td className="py-3 pl-4 pr-3">
                    <PlatformTag platform={r.platform} muted={dim} strong />
                  </td>
                  <Td>{r.followers == null ? '—' : compact(r.followers)}</Td>
                  <td className="px-3 py-3 text-right">
                    {r.followersDelta == null || r.followersDelta === 0 ? (
                      <Figure tone="var(--color-text-muted)">—</Figure>
                    ) : (
                      <Figure tone={r.followersDelta > 0 ? 'var(--color-success)' : 'var(--color-error)'}>
                        {r.followersDelta > 0 ? '+' : '−'}{compact(Math.abs(r.followersDelta))}
                      </Figure>
                    )}
                  </td>
                  <Td>{r.views == null ? '—' : compact(r.views)}</Td>
                  <Td>{r.engagement == null ? '—' : compact(r.engagement)}</Td>
                  <td className="py-3 pl-3 pr-4 text-right">
                    <StatusCell status={r.status} percent={r.viewsPercent} label={status.label} color={status.color} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

function StatusCell({
  status,
  percent,
  label,
  color,
}: {
  status: RowStatus;
  percent: number | null;
  label: string;
  color: string;
}) {
  if (status === 'MISSING') {
    return <span className="text-[11.5px]" style={{ color }}>{label}</span>;
  }
  const Icon = status === 'UP' ? ArrowUpRight : status === 'DOWN' ? ArrowDownRight : Minus;
  return (
    <span title={label}>
      <DeltaMark good={status === 'UP' ? true : status === 'DOWN' ? false : null} icon={Icon}>
        {percent != null ? `${percent > 0 ? '+' : ''}${percent}%` : '—'}
      </DeltaMark>
    </span>
  );
}

function Th({ children, align, last }: { children: React.ReactNode; align?: 'right'; last?: boolean }) {
  return (
    <th
      className="py-2.5 text-xs font-medium"
      style={{
        color: 'var(--color-text-muted)',
        textAlign: align ?? 'left',
        whiteSpace: 'nowrap',
        paddingLeft: align === 'right' ? 12 : 16,
        paddingRight: align === 'right' ? (last ? 16 : 12) : 0,
      }}
    >
      {children}
    </th>
  );
}

function Td({ children }: { children: React.ReactNode }) {
  return (
    <td className="px-3 py-3 text-right">
      <Figure>{children}</Figure>
    </td>
  );
}
