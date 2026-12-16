'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { pollDatHostMap } from '../match-actions';
import { tr } from '@/lib/i18n';
import { DATHOST_MAP_STATUS_COLORS, DATHOST_POLL_INTERVAL_MS } from '@/constants';
import type { CS2Match, DatHostLiveScore } from '@/types';

interface LiveMatchCardProps {
  match: CS2Match;
}

export function LiveMatchCard({ match }: LiveMatchCardProps) {
  const t = tr.cs2.dathost;
  const maps = match.maps || [];
  const team1Tag = match.team1?.tag || 'T1';
  const team2Tag = match.team2?.tag || 'T2';

  // Series score
  let seriesTeam1 = 0;
  let seriesTeam2 = 0;
  for (const m of maps) {
    if (m.winner_team_id === match.team1_id) seriesTeam1++;
    else if (m.winner_team_id === match.team2_id) seriesTeam2++;
  }

  // Active map
  const activeMap = maps.find(
    (m) =>
      m.dathost_status === 'CREATED' ||
      m.dathost_status === 'WAITING_PLAYERS' ||
      m.dathost_status === 'LIVE',
  );

  const [liveScore, setLiveScore] = useState<DatHostLiveScore | null>(null);

  const activeMapId = activeMap?.id;

  // Dış sistemi (DatHost) yokla; skor yalnızca yanıt gelince (.then) güncellenir.
  useEffect(() => {
    if (!activeMapId) return;
    let active = true;
    const tick = () => {
      void pollDatHostMap(activeMapId).then((r) => { if (active && r.data) setLiveScore(r.data); });
    };
    tick();
    const interval = setInterval(tick, DATHOST_POLL_INTERVAL_MS);
    return () => { active = false; clearInterval(interval); };
  }, [activeMapId]);

  const mapScore1 = liveScore?.team1_score ?? activeMap?.team1_score ?? 0;
  const mapScore2 = liveScore?.team2_score ?? activeMap?.team2_score ?? 0;
  const rounds = liveScore?.rounds_played ?? activeMap?.rounds_played ?? 0;

  const statusBadge = activeMap?.dathost_status;
  const statusLabel = statusBadge
    ? t.mapStatus[statusBadge as keyof typeof t.mapStatus] || statusBadge
    : null;
  const statusColor = statusBadge
    ? DATHOST_MAP_STATUS_COLORS[statusBadge] || ''
    : '';

  return (
    <Link
      href={`/matches/${match.id}`}
      className="block rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-tertiary)] p-4 hover:border-[var(--color-border-hover)] transition-colors"
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-medium text-[var(--color-text-primary)]">
          {team1Tag} vs {team2Tag}
        </span>
        <span className="text-xs text-[var(--color-text-muted)]">
          BO{maps.length > 0 ? Math.max(maps.length, 3) : 3}
        </span>
      </div>

      {/* Series Score */}
      <div className="flex items-center justify-center gap-3 mb-3">
        <span className="text-lg font-semibold text-[var(--color-text-primary)] tabular-nums">{seriesTeam1}</span>
        <span className="text-xs text-[var(--color-text-muted)]">—</span>
        <span className="text-lg font-semibold text-[var(--color-text-primary)] tabular-nums">{seriesTeam2}</span>
      </div>

      {/* Active Map */}
      {activeMap && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            {statusBadge && (
              <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${statusColor}`}>
                {statusBadge === 'LIVE' && (
                  <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-[var(--color-error)] animate-pulse" />
                )}
                {statusLabel}
              </span>
            )}
            <span className="text-xs text-[var(--color-text-secondary)]">
              Map {activeMap.map_number}: {activeMap.map.replace('de_', '')}
            </span>
          </div>

          {statusBadge === 'LIVE' && (
            <div className="flex items-center justify-center gap-3">
              <span className="text-sm font-medium text-[var(--color-text-primary)] tabular-nums">{mapScore1}</span>
              <span className="text-xs text-[var(--color-text-muted)]">—</span>
              <span className="text-sm font-medium text-[var(--color-text-primary)] tabular-nums">{mapScore2}</span>
              <span className="text-xs text-[var(--color-text-muted)]">R:{rounds}</span>
            </div>
          )}
        </div>
      )}

      {/* No active map */}
      {!activeMap && maps.length > 0 && (
        <p className="text-xs text-[var(--color-text-muted)]">{t.startNextMap}</p>
      )}
    </Link>
  );
}
