'use client';

/**
 * Takvim görünümü: bu haftadan başlayıp altı hafta; yayın ve çekim günleri.
 * Uzun videosu olmayan hafta işaretlenir, tarihi verilmemiş uzun videolar
 * altta listelenir. Kurallar `calendarWeeks` / `unscheduledLong`
 * (src/lib/content-board.ts); satıra basınca kart açılır, tarih orada verilir.
 */

import { Badge } from '@/components/ui/badge';
import { Panel, PanelHeader } from '@/components/ui/panel';
import { calendarWeeks, formatLabel, isLongVideo, stageLabel, unscheduledLong } from '@/lib/content-board';
import type { BoardCard } from './content-queue.constants';

const dayFmt = new Intl.DateTimeFormat('tr-TR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const rangeFmt = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const asDate = (iso: string) => new Date(`${iso}T00:00:00Z`);

interface CalendarProps {
  cards: BoardCard[];
  today: string;
  onOpen: (id: string) => void;
}

function Row({ card, date, kind, onOpen }: { card: BoardCard; date: string | null; kind: 'YAYIN' | 'CEKIM' | null; onOpen: (id: string) => void }) {
  const format = formatLabel(card.content_type);
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(card.id)}
        className="flex w-full flex-wrap items-center gap-2 px-4 py-2.5 text-left transition-colors hover:bg-[var(--color-bg-tertiary)]"
      >
        {date && <span className="w-24 shrink-0 text-xs tabular-nums text-[var(--color-text-muted)]">{dayFmt.format(asDate(date))}</span>}
        {kind && <Badge size="sm" tone={kind === 'CEKIM' ? 'info' : 'success'}>{kind === 'CEKIM' ? 'Çekim' : 'Yayın'}</Badge>}
        <span className="min-w-0 flex-1 truncate text-sm text-[var(--color-text-primary)]">{card.title}</span>
        {format && <Badge size="sm" tone={isLongVideo(card) ? 'accent' : 'neutral'}>{format}</Badge>}
        <span className="text-xs text-[var(--color-text-muted)]">{stageLabel(card.stage)}</span>
      </button>
    </li>
  );
}

export function ContentCalendar({ cards, today, onOpen }: CalendarProps) {
  const weeks = calendarWeeks(cards, today);
  const waiting = unscheduledLong(cards);

  return (
    <div className="space-y-2">
      <Panel>
        <PanelHeader title="Önümüzdeki 6 hafta" hint="Yayın tarihi ve çekim günü verilmiş içerikler. Tarihi kartın içinden değiştir." />
        {weeks.map((w, i) => (
          <section key={w.start} className="border-t border-[var(--color-border)] first-of-type:border-t-0">
            <div className="flex flex-wrap items-center gap-2 px-4 pb-1 pt-3">
              <h4 className="text-sm font-medium text-[var(--color-text-primary)]">
                {rangeFmt.format(asDate(w.start))} – {rangeFmt.format(asDate(w.end))}
              </h4>
              {i === 0 && <span className="text-xs text-[var(--color-text-muted)]">bu hafta</span>}
              {!w.hasLong && <Badge size="sm" tone="error">Uzun video yok</Badge>}
            </div>
            {w.entries.length === 0 ? (
              <p className="px-4 pb-3 text-xs text-[var(--color-text-muted)]">Bu hafta planlı içerik yok.</p>
            ) : (
              <ul className="pb-1">
                {w.entries.map((e) => <Row key={`${e.card.id}-${e.kind}`} card={e.card} date={e.date} kind={e.kind} onOpen={onOpen} />)}
              </ul>
            )}
          </section>
        ))}
      </Panel>

      {waiting.length > 0 && (
        <Panel>
          <PanelHeader title="Tarihi verilmemiş uzun videolar" count={waiting.length} hint="Karta bas, yayın tarihi ver: boş haftaya yerleşir." />
          <ul className="divide-y divide-[var(--color-border)]">
            {waiting.map((c) => <Row key={c.id} card={c} date={null} kind={null} onOpen={onOpen} />)}
          </ul>
        </Panel>
      )}
    </div>
  );
}
