'use client';

/**
 * Günlük defteri.
 *   Sol (geniş) : seçili günün sayfası — tarih, hafta şeridi, üç soru.
 *   Sağ         : seri + haftanın toplamı (pazar akşamı "bu hafta ne yaptık").
 *   Alt         : haftalara ayrılmış geçmiş, aranabilir.
 * Telefonda tek sütun: sayfa → hafta → geçmiş.
 */

import * as React from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { summarizeDay } from '@/lib/daily-ops';
import { EMPTY_TOTALS, groupByWeek, journalText, type JournalDay, type JournalStreak } from '@/lib/day-journal';
import { weekStartOf } from '@/lib/utils/dates';
import { DayJournal } from '@/components/daily/day-journal';
import { dayParts, filterEntries } from './journal.constants';
import { WeekStats, WeekStrip } from './journal-week';
import { JournalHistory } from './journal-history';

const CARD = 'rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)]';

export function JournalBook({
  today,
  editing,
  days,
  writtenDates,
  streak,
}: {
  today: string;
  editing: JournalDay;
  days: JournalDay[];
  writtenDates: string[];
  streak: JournalStreak;
}) {
  const [query, setQuery] = React.useState('');
  const written = React.useMemo(() => new Set(writtenDates), [writtenDates]);

  const weeks = React.useMemo(() => {
    const matched = filterEntries(days.map((d) => ({ ...d, note_date: d.date, body: journalText(d) })), query);
    return groupByWeek(matched);
  }, [days, query]);

  const thisWeek = React.useMemo(() => {
    const ws = weekStartOf(editing.date);
    return groupByWeek(days.filter((d) => weekStartOf(d.date) === ws))[0]?.totals ?? EMPTY_TOTALS;
  }, [days, editing.date]);

  const isToday = editing.date === today;
  const p = dayParts(editing.date);

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-6">
        <article className={`${CARD} px-4 pb-4 pt-5 sm:px-6 sm:pt-6`}>
          <header className="mb-4 space-y-4">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--color-text-muted)]">
                  {isToday ? `Bugün · ${p.weekday}` : p.weekday}
                </p>
                <h2 className="mt-1 text-[28px] font-semibold leading-none tracking-tight text-[var(--color-text-primary)]">
                  {p.dayMonth}
                </h2>
              </div>
              {!isToday && (
                <Link href="/gunluk" className="pb-0.5 text-xs font-medium text-[var(--color-accent-light)] hover:text-[var(--color-text-primary)]">
                  Bugüne dön
                </Link>
              )}
            </div>
            <WeekStrip day={editing.date} today={today} written={written} />
            {editing.metrics && (
              <p className="text-xs leading-5 text-[var(--color-text-muted)]">{summarizeDay(editing.metrics)}</p>
            )}
          </header>

          <DayJournal key={editing.date} day={editing.date} isToday={isToday}
            initial={{ note: editing.note, learned: editing.learned, plan: editing.plan }} />
        </article>

        <aside className={`${CARD} h-fit p-5`}>
          <WeekStats totals={thisWeek} streak={streak} />
        </aside>
      </div>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold tracking-tight text-[var(--color-text-primary)]">Geçmiş</h2>
          <label className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]" />
            <span className="sr-only">Notlarda ara</span>
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Notlarda ara…" className="pl-9" />
          </label>
        </div>
        {weeks.length === 0 ? (
          <p className="text-sm text-[var(--color-text-muted)]">{query ? 'Eşleşen gün yok.' : 'Henüz kayıt yok. İlk notu yukarıya yaz.'}</p>
        ) : (
          <JournalHistory weeks={weeks} activeDay={editing.date} />
        )}
      </section>
    </div>
  );
}
