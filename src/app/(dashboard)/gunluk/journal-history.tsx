/**
 * Günlük — geçmiş: haftalara ayrılmış zaman çizelgesi.
 * Solda gün (büyük rakam + gün adı), sağda o günün notu, öğrenilen ve plan.
 */

import Link from 'next/link';
import { Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { summarizeDay } from '@/lib/daily-ops';
import { addDaysISO } from '@/lib/utils/dates';
import { isWritten, type JournalDay, type JournalWeek } from '@/lib/day-journal';
import { dayParts } from './journal.constants';

function weekTitle(weekStart: string): string {
  const a = dayParts(weekStart);
  const b = dayParts(addDaysISO(weekStart, 6));
  return `${a.dayMonth} – ${b.dayMonth}`;
}

function DayEntry({ day, active }: { day: JournalDay; active: boolean }) {
  const p = dayParts(day.date);
  const written = isWritten(day);
  return (
    <li className={cn('grid grid-cols-[48px_minmax(0,1fr)] gap-x-4 px-4 py-4 sm:grid-cols-[56px_minmax(0,1fr)] sm:px-5',
      active && 'bg-[var(--color-accent-muted)]')}>
      <Link href={`/gunluk?gun=${day.date}`} className="group text-center" title="Bu günü aç">
        <p className="font-mono text-2xl font-semibold leading-none tabular-nums text-[var(--color-text-primary)] group-hover:text-[var(--color-accent-light)]">
          {p.day}
        </p>
        <p className="mt-1 text-[11px] uppercase tracking-wide text-[var(--color-text-muted)]">{p.weekdayShort}</p>
      </Link>

      <div className="min-w-0 space-y-2.5">
        {day.metrics && <p className="text-xs text-[var(--color-text-muted)]">{summarizeDay(day.metrics)}</p>}
        {day.note && <p className="whitespace-pre-line text-[15px] leading-7 text-[var(--color-text-primary)]">{day.note}</p>}
        {day.learned && (
          <p className="whitespace-pre-line border-l-2 border-[var(--color-accent)] pl-3 text-sm leading-6 text-[var(--color-text-secondary)]">
            {day.learned}
          </p>
        )}
        {day.plan.length > 0 && (
          <div>
            <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-[var(--color-text-muted)]">Ertesi gün</p>
            <ul className="space-y-1">
              {day.plan.map((it) => (
                <li key={it.text} className="flex items-start gap-2 text-sm">
                  <span className={cn('mt-[5px] flex h-3.5 w-3.5 flex-shrink-0 items-center justify-center rounded-[4px] border',
                    it.done ? 'border-[var(--color-success)] text-[var(--color-success)]'
                      : it.dropped ? 'border-[var(--color-border)] text-[var(--color-text-muted)]'
                        : 'border-[var(--color-border-hover)]')}>
                    {it.done && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                    {it.dropped && <X className="h-2.5 w-2.5" strokeWidth={3} />}
                  </span>
                  <span className={cn('leading-6',
                    it.done || it.dropped ? 'text-[var(--color-text-muted)] line-through' : 'text-[var(--color-text-secondary)]')}>
                    {it.text}
                    {it.dropped && <span className="ml-1.5 text-xs no-underline">· vazgeçildi</span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {!written && (
          <Link href={`/gunluk?gun=${day.date}`} className="inline-block text-xs text-[var(--color-accent-light)] hover:text-[var(--color-text-primary)]">
            Not yazılmamış — yaz
          </Link>
        )}
      </div>
    </li>
  );
}

export function JournalHistory({ weeks, activeDay }: { weeks: JournalWeek[]; activeDay: string }) {
  return (
    <div className="space-y-4">
      {weeks.map((w) => {
        const t = w.totals;
        return (
          <section key={w.weekStart}
            className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)]">
            <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-[var(--color-border)] px-4 py-3 sm:px-5">
              <h3 className="text-sm font-semibold tracking-tight text-[var(--color-text-primary)]">{weekTitle(w.weekStart)}</h3>
              <p className="font-mono text-[11px] tabular-nums text-[var(--color-text-muted)]">
                {t.streams} yayın · {t.voice + t.edit} ses/kurgu · {t.published} içerik · not {t.written}/7
                {t.planTotal ? ` · plan ${t.planDone}/${t.planTotal}` : ''}
              </p>
            </header>
            <ul className="divide-y divide-[var(--color-border)]">
              {w.days.map((d) => <DayEntry key={d.date} day={d} active={d.date === activeDay} />)}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
