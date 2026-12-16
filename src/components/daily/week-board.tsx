'use client';

/**
 * "Bu hafta" — bugünden itibaren 7 günün planı tek bakışta.
 * Boş gün açıkça "boş" der; gün kartındaki + o güne görev açar.
 * Akşam yazılan "yarın" maddeleri yarının sütununda görünür.
 * Maçlar arhaval.com'dan tarayıcıda okunur (bkz. match-suggestions.tsx).
 */

import * as React from 'react';
import Link from 'next/link';
import { CalendarPlus, CheckSquare, Clapperboard, Film, NotebookPen, Plus, Radio, Swords, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { trDayOf } from '@/lib/utils/dates';
import { useYaklasanMaclar } from '@/hooks/use-yaklasan-maclar';
import type { WeekDay, WeekItem, WeekItemKind, WeekSummary } from '@/lib/week-plan';
import { TaskForm, type AssignableUser } from '@/components/tasks/task-form';
import { dayParts } from '@/app/(dashboard)/gunluk/journal.constants';

const KIND: Record<WeekItemKind, { icon: LucideIcon; color: string; label: string }> = {
  PLAN: { icon: NotebookPen, color: 'var(--color-accent-light)', label: 'Plan' },
  STREAM: { icon: Radio, color: 'var(--color-error)', label: 'Yayın' },
  MATCH: { icon: Swords, color: 'var(--color-warning)', label: 'Maç' },
  SHOOT: { icon: Clapperboard, color: 'var(--color-info)', label: 'Çekim' },
  CONTENT: { icon: Film, color: 'var(--color-success)', label: 'İçerik' },
  TASK: { icon: CheckSquare, color: 'var(--color-text-secondary)', label: 'Görev' },
};
const ORDER: WeekItemKind[] = ['PLAN', 'STREAM', 'MATCH', 'SHOOT', 'CONTENT', 'TASK'];

function Item({ item }: { item: WeekItem }) {
  const k = KIND[item.kind];
  const Icon = k.icon;
  return (
    <li>
      <Link href={item.href} title={`${k.label}: ${item.title}`}
        className="flex items-start gap-2 rounded-[var(--radius-sm)] px-1.5 py-1 hover:bg-[var(--color-bg-tertiary)]">
        <Icon className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" style={{ color: k.color }} />
        <span className="min-w-0">
          <span className="line-clamp-2 text-[13px] leading-5 text-[var(--color-text-primary)]">{item.title}</span>
          {item.meta && <span className="block truncate text-[11px] text-[var(--color-text-muted)]">{item.meta}</span>}
        </span>
      </Link>
    </li>
  );
}

function DayCard({ day, index, onAdd, selected }: { day: WeekDay; index: number; onAdd: () => void; selected: boolean }) {
  const p = dayParts(day.date);
  const tag = index === 0 ? 'Bugün' : index === 1 ? 'Yarın' : p.weekday;
  const items = [...day.items].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  const hasStream = items.some((i) => i.kind === 'STREAM');
  // Maç olan günde yayın yoksa asıl boşluk budur — bugün dahil uyar.
  const matchNoStream = !hasStream && items.some((i) => i.kind === 'MATCH');
  const noStream = !hasStream && (index > 0 || matchNoStream);
  return (
    <div className={cn(
      'flex w-[200px] flex-shrink-0 snap-start flex-col rounded-[var(--radius-lg)] border xl:w-auto',
      // Boş gün geri çekilir; dolu günler öne çıksın.
      items.length ? 'bg-[var(--color-bg-secondary)]' : 'bg-transparent',
      selected ? 'border-[var(--color-accent)]' : index === 0 ? 'border-[var(--color-border-hover)]' : 'border-[var(--color-border)]'
    )}>
      <div className="flex items-start justify-between gap-2 px-3 pt-3">
        <div>
          <p className={cn('text-[11px] font-medium uppercase tracking-wide',
            index < 2 ? 'text-[var(--color-accent-light)]' : 'text-[var(--color-text-muted)]')}>{tag}</p>
          <p className="font-mono text-xl font-semibold leading-tight tabular-nums text-[var(--color-text-primary)]">{p.day}</p>
        </div>
        <button type="button" onClick={onAdd} title={`${p.dayMonth} için görev ver`} aria-label={`${p.dayMonth} için görev ver`}
          className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-md)] text-[var(--color-text-muted)] hover:bg-[var(--color-bg-tertiary)] hover:text-[var(--color-text-primary)]">
          <Plus className="h-4 w-4" />
        </button>
      </div>
      <div className="flex-1 px-1.5 pb-2 pt-1.5">
        {items.length ? (
          <ul className="space-y-0.5">{items.map((i) => <Item key={i.key} item={i} />)}</ul>
        ) : (
          <p className="px-1.5 py-1 text-xs text-[var(--color-text-muted)]">Plan yok</p>
        )}
      </div>
      {noStream && (
        <Link href="/work-items/planla"
          className={cn('border-t border-[var(--color-border)] px-3 py-2 text-[11px] hover:text-[var(--color-text-primary)]',
            matchNoStream ? 'font-medium text-[var(--color-warning)]' : 'text-[var(--color-text-muted)]')}>
          {matchNoStream ? 'Maç var, yayın planlanmadı' : 'Yayın planlanmadı · planla'}
        </Link>
      )}
    </div>
  );
}

export function WeekBoard({
  today,
  days,
  summary,
  users,
  tasksMissing,
}: {
  today: string;
  days: WeekDay[];
  summary: WeekSummary;
  users: AssignableUser[];
  tasksMissing: boolean;
}) {
  const [addFor, setAddFor] = React.useState<string | null>(null);
  const { maclar } = useYaklasanMaclar();

  const withMatches = React.useMemo(() => days.map((d) => ({
    ...d,
    items: [
      ...d.items,
      ...maclar
        .filter((m) => m.baslangic && trDayOf(m.baslangic) === d.date)
        .map<WeekItem>((m) => ({ key: `m-${m.id}`, kind: 'MATCH', title: `${m.takimAd} – ${m.rakipAd}`, meta: m.saat, href: '/gorsel-studyosu' })),
    ],
  })), [days, maclar]);

  const parts = [
    `${summary.streams} yayın planlı`,
    `${summary.content} içerik çıkacak`,
    `${summary.tasks} görev`,
    summary.noStreamDays.length ? `${summary.noStreamDays.length} günde yayın yok` : null,
  ].filter(Boolean);

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold text-[var(--color-text-primary)]">Bu hafta</h2>
          <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">{parts.join(' · ')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/gunluk#j-${today}-plan`}
            className={cn('inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-md)] px-3 text-xs font-medium',
              summary.tomorrowPlanned
                ? 'border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                : 'bg-[var(--color-accent)] text-white hover:bg-[var(--color-accent-hover)]')}>
            <NotebookPen className="h-3.5 w-3.5" /> {summary.tomorrowPlanned ? 'Yarının planı yazıldı' : 'Yarını planla'}
          </Link>
          <Link href="/work-items/planla"
            className="inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">
            <CalendarPlus className="h-3.5 w-3.5" /> Yayın planla
          </Link>
        </div>
      </div>

      <div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 xl:mx-0 xl:grid xl:grid-cols-7 xl:overflow-visible xl:px-0">
        {withMatches.map((d, i) => (
          <DayCard key={d.date} day={d} index={i} selected={addFor === d.date}
            onAdd={() => setAddFor((v) => (v === d.date ? null : d.date))} />
        ))}
      </div>

      {addFor && !tasksMissing && (
        <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4">
          <p className="mb-3 text-sm font-semibold text-[var(--color-text-primary)]">
            {dayParts(addFor).dayMonth} için görev
          </p>
          <TaskForm users={users} today={today} defaults={{ dueDate: addFor }}
            onDone={() => setAddFor(null)} onCancel={() => setAddFor(null)} />
        </div>
      )}
    </section>
  );
}
