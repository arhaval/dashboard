/**
 * TeamStandings — Puan durumu tablosu
 * Puan = kazanılan harita sayısı
 * Sıralama: Puan → Galibiyet → Alfabe
 */

import type { CS2TeamStanding } from '@/types';

// Takım tag'lerine göre renkler — koyu arka planda okunabilir
const TEAM_COLORS: Record<string, { bg: string; text: string }> = {
  AK47: { bg: 'bg-[var(--color-error-muted)]', text: 'text-[var(--color-error)]' },
  BHEAM: { bg: 'bg-[var(--color-info-muted)]', text: 'text-[var(--color-info)]' },
  MAMBA: { bg: 'bg-[var(--color-success-muted)]', text: 'text-[var(--color-success)]' },
  BORU: { bg: 'bg-cyan-900/40', text: 'text-cyan-400' },
  BUSC: { bg: 'bg-[var(--color-bg-tertiary)]', text: 'text-[var(--color-text-secondary)]' },
  CRMSN: { bg: 'bg-rose-900/40', text: 'text-rose-400' },
  GEGEN: { bg: 'bg-[var(--color-warning-muted)]', text: 'text-[var(--color-warning)]' },
  HIZAL: { bg: 'bg-[var(--color-bg-tertiary)]', text: 'text-[var(--color-text-secondary)]' },
  METAL: { bg: 'bg-[var(--color-bg-tertiary)]', text: 'text-[var(--color-text-secondary)]' },
  SIKLA: { bg: 'bg-lime-900/40', text: 'text-lime-400' },
};

function getTeamColor(tag: string) {
  return TEAM_COLORS[tag] || { bg: 'bg-[var(--color-accent-muted)]', text: 'text-[var(--color-accent)]' };
}

interface TeamStandingsProps {
  data: CS2TeamStanding[];
}

export function TeamStandings({ data }: TeamStandingsProps) {
  return (
    <div className="surface-card overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-[var(--color-border)]">
            <th className="px-4 py-3 text-left text-xs font-medium text-[var(--color-text-muted)]">
              #
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-[var(--color-text-muted)]">
              Takım
            </th>
            <th className="px-4 py-3 text-center text-xs font-medium text-[var(--color-text-muted)]">
              Oynanan Maç
            </th>
            <th className="px-4 py-3 text-center text-xs font-medium text-[var(--color-text-muted)]">
              Galibiyet
            </th>
            <th className="px-4 py-3 text-center text-xs font-medium text-[var(--color-text-muted)]">
              Kazanılan Harita
            </th>
            <th className="px-4 py-3 text-center text-xs font-medium text-[var(--color-accent)]">
              Puan
            </th>
          </tr>
        </thead>
        <tbody>
          {data.map((team, index) => {
            const color = getTeamColor(team.team_tag);
            return (
              <tr
                key={team.team_id}
                className={
                  index % 2 === 0
                    ? 'bg-[var(--color-bg-primary)]'
                    : 'bg-[var(--color-bg-secondary)]'
                }
              >
                <td className="px-4 py-3 text-sm font-semibold">
                  <span
                    className={
                      index === 0
                        ? 'text-[var(--color-warning)]'
                        : index === 1
                        ? 'text-[var(--color-text-secondary)]'
                        : index === 2
                        ? 'text-[var(--color-text-muted)]'
                        : 'text-[var(--color-text-muted)]'
                    }
                  >
                    {index + 1}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-[var(--radius-sm)] px-2 py-0.5 text-xs font-semibold ${color.bg} ${color.text}`}
                    >
                      {team.team_tag}
                    </span>
                    <span className="text-sm font-medium text-[var(--color-text-primary)]">
                      {team.team_name}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3 text-center text-sm text-[var(--color-text-secondary)]">
                  {team.matches_played}
                </td>
                <td className="px-4 py-3 text-center text-sm text-[var(--color-text-primary)]">
                  {team.matches_won}
                </td>
                <td className="px-4 py-3 text-center text-sm text-[var(--color-text-primary)]">
                  {team.maps_won}
                </td>
                <td className="px-4 py-3 text-center text-lg font-semibold text-[var(--color-accent)]">
                  {team.points}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
