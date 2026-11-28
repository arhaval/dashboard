/**
 * Günlük — hafta parçaları.
 *   WeekStrip : Pzt…Paz şeridi; not yazılan gün dolu nokta, seçili gün vurgulu.
 *   WeekStats : haftanın toplamı (pazar akşamı "bu hafta ne yaptık").
 */

import Link from 'next/link';
import { cn, formatCurrency } from '@/lib/utils';
import { addDaysISO, weekStartOf } from '@/lib/utils/dates';
import type { JournalStreak, WeekTotals } from '@/lib/day-journal';
import { dayParts } from './journal.constants';

export function WeekStrip({
  day,
  today,
  written,
}: {
  day: string;
  today: string;
  written: Set<string>;
}) {
  const start = weekStartOf(day);
  const days = Array.from({ length: 7 }, (_, i) => addDaysISO(start, i));
  const prev = addDaysISO(start, -7);
  const next = addDaysISO(start, 7);

  return (
    <div className="flex items-center gap-1">
      <Link href={`/gunluk?gun=${prev}`} title="Önceki hafta" aria-label="Önceki hafta"
        className="flex h-11 w-6 items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]">‹</Link>
      <ol className="grid flex-1 grid-cols-7 gap-1">
        {days.map((d) => {
          const p = dayParts(d);
          const future = d > today;
          const selected = d === day;
          const cell = (
            <span className={cn(
              'flex h-11 flex-col items-center justify-center gap-0.5 rounded-[var(--radius-md)] border text-center',
              selected
                ? 'border-[var(--color-accent)] bg-[var(--color-accent-muted)]'
                : 'border-transparent',
              !future && !selected && 'hover:bg-[var(--color-bg-tertiary)]'
            )}>
              <span className={cn('text-[10px] uppercase tracking-wide',
                d === today ? 'text-[var(--color-accent-light)]' : 'text-[var(--color-text-muted)]')}>{p.weekdayShort}</span>
              <span className={cn('font-mono text-sm tabular-nums',
                future ? 'text-[var(--color-border-hover)]' : 'text-[var(--color-text-primary)]')}>{p.day}</span>
              <span className={cn('h-1 w-1 rounded-full',
                written.has(d) ? 'bg-[var(--color-success)]' : 'bg-transparent')} aria-hidden />
            </span>
          );
          return (
            <li key={d}>
              {future ? cell : (
                <Link href={d === today ? '/gunluk' : `/gunluk?gun=${d}`} aria-current={selected ? 'date' : undefined}
                  title={`${p.dayMonth}${written.has(d) ? ' · not var' : ''}`}>
                  {cell}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
      {next <= today ? (
        <Link href={`/gunluk?gun=${next}`} title="Sonraki hafta" aria-label="Sonraki hafta"
          className="flex h-11 w-6 items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]">›</Link>
      ) : <span className="w-6" />}
    </div>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2">
      <dt className="text-sm text-[var(--color-text-secondary)]">{label}</dt>
      <dd className="font-mono text-sm tabular-nums" style={{ color: tone ?? 'var(--color-text-primary)' }}>{value}</dd>
    </div>
  );
}

export function WeekStats({ totals, streak }: { totals: WeekTotals; streak: JournalStreak }) {
  return (
    <div>
      <div className="flex items-end justify-between gap-3 pb-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--color-text-muted)]">Seri</p>
          <p className="mt-1 font-mono text-[32px] font-semibold leading-none tabular-nums text-[var(--color-text-primary)]">
            {streak.streak}
            <span className="ml-1.5 font-sans text-sm font-normal text-[var(--color-text-muted)]">gün</span>
          </p>
        </div>
        <p className={cn('pb-0.5 text-right text-xs', streak.writtenToday ? 'text-[var(--color-success)]' : 'text-[var(--color-text-muted)]')}>
          {streak.writtenToday ? 'Bugün yazıldı' : 'Bugünün notu bekliyor'}
        </p>
      </div>
      <p className="border-t border-[var(--color-border)] pt-4 text-[11px] font-medium uppercase tracking-wide text-[var(--color-text-muted)]">
        Bu hafta
      </p>
      <dl className="divide-y divide-[var(--color-border)]">
        <Row label="Not yazılan gün" value={`${totals.written}/7`} />
        <Row label="Plan" value={totals.planTotal ? `${totals.planDone}/${totals.planTotal}` : '—'} />
        <Row label="Yayın · harita" value={`${totals.streams} · ${totals.maps}`} />
        <Row label="Seslendirme / kurgu" value={`${totals.voice} / ${totals.edit}`} />
        <Row label="Yayınlanan içerik" value={String(totals.published)} />
        <Row label="Biten görev" value={String(totals.tasksDone)} />
        <Row label="Gelir" value={totals.income ? formatCurrency(totals.income) : '—'}
          tone={totals.income ? 'var(--color-success)' : undefined} />
      </dl>
    </div>
  );
}
