'use client';

/**
 * Özel içerik: yalnız bizde çıkan tweet fikirleri. İki seri yan yana; her
 * pazartesi yenilenir, seçilen ve geçilen bir daha gelmez. Paylaşmayı kişi yapar.
 */

import { useMemo } from 'react';
import { Badge } from '@/components/ui/badge';
import { Panel, PanelHeader } from '@/components/ui/panel';
import { useSeriesMatches } from '@/hooks/use-series-matches';
import { compactTR } from '@/lib/utils/formatters';
import { formatRatio } from '@/lib/what-works';
import { karneIdeas, periodOf, pickedThisWeek, questionIdeas, type Interest } from '@/lib/x-series';
import type { SeriesResult } from '@/services/x-desk.service';
import { SeriesColumn } from './series-column';

/** Sonuç listesinde en çok bu kadar seçilmiş fikir. */
const RESULTS = 6;

export function OwnContent({ rows, now, interest }: { rows: SeriesResult[]; now: string; interest: Interest }) {
  const at = useMemo(() => new Date(now), [now]);
  const matches = useSeriesMatches(periodOf(at).days);
  const used = useMemo(() => new Set(rows.map((r) => r.key)), [rows]);
  const karne = useMemo(
    () => (matches.state === 'ready' ? karneIdeas(matches.matches, at, used, interest) : []),
    [matches, at, used, interest]
  );
  const questions = useMemo(() => questionIdeas(at, used), [at, used]);
  const taken = rows.filter((r) => r.decision === 'take').slice(0, RESULTS);

  return (
    <Panel>
      <PanelHeader title="Özel içerik" hint="Yalnız sende çıkan tweet'ler; her pazartesi yeni fikirler. Haftada bir karne, bir soru yeter." />
      <div className="grid divide-y divide-[var(--color-border)] xl:grid-cols-2 xl:divide-x xl:divide-y-0">
        <SeriesColumn title="Karne" about="Türk oyuncu ve takımların sayıları, görseliyle" ideas={karne} picked={pickedThisWeek(rows, 'karne', at)}
          empty={matches.state === 'loading' ? 'Maçlar arhaval.com\'dan geliyor…'
            : matches.state === 'error' ? 'arhaval.com\'dan maçlar alınamadı. Sayfayı yenile; düzelmezse haber ver.'
              : 'Bu dönem için yeterli maç yok ya da hepsini kullandın.'} />
        <SeriesColumn title="Sen kur" about="Takipçiye soru" ideas={questions} picked={pickedThisWeek(rows, 'soru', at)}
          empty="Bütün soruları kullandın; yeni soru eklemek gerekiyor." />
      </div>
      {taken.length > 0 && (
        <div className="border-t border-[var(--color-border)] px-4 py-3">
          <h4 className="text-[13px] text-[var(--color-text-muted)]">Seçtiklerin nasıl gitti</h4>
          <ul className="mt-2 divide-y divide-[var(--color-border)] text-sm">
            {taken.map((r) => <ResultRow key={r.id} row={r} />)}
          </ul>
        </div>
      )}
    </Panel>
  );
}

function ResultRow({ row }: { row: SeriesResult }) {
  const tweet = row.tweets[0];
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
      <span className="min-w-0 text-[var(--color-text-primary)]">{row.title}</span>
      {tweet ? (
        <span className="flex items-center gap-2 text-[13px] tabular-nums text-[var(--color-text-secondary)]">
          {compactTR(tweet.impressions)} görüntülenme
          {tweet.ratio != null ? <Badge size="sm" tone={tweet.ratio >= 1.2 ? 'success' : 'neutral'}>{formatRatio(tweet.ratio)}</Badge> : <Badge size="sm">sayılıyor</Badge>}
          <a href={tweet.url} target="_blank" rel="noopener noreferrer" className="text-[var(--color-text-primary)] hover:underline">X&apos;te aç</a>
        </span>
      ) : (
        <span className="text-[13px] text-[var(--color-text-muted)]">Tweet&apos;i henüz gelmedi; atınca ertesi gece bağlanır</span>
      )}
    </li>
  );
}
