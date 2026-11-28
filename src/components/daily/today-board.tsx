/**
 * Ana ekranın tepesi — "Bugün".
 *   Yapmalıyız  : bugün biten / geciken görevler + sistemin "şimdi" dediği işler
 *   Yapabiliriz : fırsatlar (hazır içerik, bekleyen aşama, maç postu, ritim)
 *   Yaptık      : bugün girilen, yayınlanan, biten
 * Altında "Bu hafta" (7 günün planı), günün notu (akşam ritüeli),
 * haftanın ritmi ve para şeridi.
 * Akşam "Yarın ne yapacağız?" diye yazılanlar ertesi gün "Dünkü plan" olur.
 */

import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { SectionHead } from '@/components/dashboard/widgets';
import { formatCurrency } from '@/lib/utils';
import type { DayMetrics, OpsItem, RhythmRow } from '@/lib/daily-ops';
import { planSourceKey, type BoardPlanItem, type JournalStreak } from '@/lib/day-journal';
import type { Task } from '@/constants/tasks';
import type { AssignableUser } from '@/components/tasks/task-form';
import { TaskList } from '@/components/tasks/task-list';
import { OpsList } from './ops-list';
import { MatchSuggestions } from './match-suggestions';
import { DaySummary } from './day-summary';
import type { JournalValue } from './day-journal';
import { PlanList } from './plan-list';
import { WeekBoard } from './week-board';
import type { WeekDay, WeekSummary } from '@/lib/week-plan';
import { NewTaskButton } from './new-task-button';

export const PANEL = 'overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)]';

export interface DoneEvent {
  key: string;
  /** HH:MM (Türkiye) — sıralama ve gösterim. */
  time: string;
  who: string | null;
  text: string;
  href: string;
}

function PanelHead({ title, count, children }: { title: string; count?: number; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] px-4 py-3">
      <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
        {title}
        {count != null && count > 0 && <span className="ml-2 text-xs font-normal text-[var(--color-text-muted)]">{count}</span>}
      </h3>
      {children}
    </div>
  );
}

function GroupLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="border-b border-[var(--color-border)] bg-[var(--color-surface-sunken)] px-4 py-1.5 text-[11px] font-medium uppercase tracking-wide text-[var(--color-text-muted)]">
      {children}
    </p>
  );
}

export interface TodayBoardProps {
  today: string;
  todayLabel: string;
  users: AssignableUser[];
  tasksMissing: boolean;
  dueTasks: Task[];
  doneTasks: Task[];
  upcomingTaskCount: number;
  mustDo: OpsItem[];
  canDo: OpsItem[];
  openTaskSources: Record<string, { assigneeName: string; dueDate: string }>;
  doneEvents: DoneEvent[];
  metrics: DayMetrics;
  journal: JournalValue;
  /** "Panelin gördüklerini ekle" metni. */
  draft: string;
  streak: JournalStreak;
  /** Akşamki "yarın" maddeleri — açık olanlar günden güne taşınır. */
  plan: BoardPlanItem[];
  /** "Bu hafta" panosu — bugünden itibaren 7 gün. */
  week: { days: WeekDay[]; summary: WeekSummary };
  yesterday: { date: string; metrics: DayMetrics | null };
  reportsMissing: boolean;
  rhythm: RhythmRow[];
  money: { net: number; receivable: number; payable: number; monthLabel: string };
}

export function TodayBoard(p: TodayBoardProps) {
  const planOpen = p.plan.filter((x) => !x.done).length;
  // Görev verilmiş plan maddesi "Görevler"de zaten sayılıyor — iki kez sayma.
  const planUnassigned = p.plan.filter((x) => !x.done && !p.openTaskSources[planSourceKey(x.text)]).length;
  const mustCount = planUnassigned + p.dueTasks.length + p.mustDo.length;
  const groups = [p.plan.length > 0, p.dueTasks.length > 0, p.mustDo.length > 0].filter(Boolean).length;

  return (
    <div className="space-y-6">
      <section>
        <SectionHead title="Bugün" chip={p.todayLabel} />
        {!p.reportsMissing && p.streak.missedYesterday && (
          <Link
            href={`/gunluk?gun=${p.yesterday.date}`}
            className="mb-3 flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-warning)] bg-[var(--color-warning-muted)] px-3 py-2 text-xs text-[var(--color-warning)] hover:border-[var(--color-text-secondary)]"
          >
            Dünün notu yazılmadı. Hatırlarken iki satır yaz.
            <span className="inline-flex items-center gap-1 font-medium">Şimdi yaz <ArrowUpRight className="h-3.5 w-3.5" /></span>
          </Link>
        )}
        {p.tasksMissing && (
          <p className="mb-3 rounded-[var(--radius-md)] border border-[var(--color-warning)] bg-[var(--color-warning-muted)] px-3 py-2 text-xs text-[var(--color-warning)]">
            Görev sistemi için 20261130 migration&apos;ı uygulanmalı. Öneriler yine de görünüyor.
          </p>
        )}
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {/* Yapmalıyız */}
          <div className={PANEL}>
            <PanelHead title="Bugün yapmalıyız" count={mustCount}>
              {!p.tasksMissing && <NewTaskButton users={p.users} today={p.today} />}
            </PanelHead>
            {p.plan.length > 0 && (
              <>
                <GroupLabel>Plan · {planOpen ? `${planOpen} açık` : 'hepsi tamam'}</GroupLabel>
                <PlanList items={p.plan} users={p.users} today={p.today} openTasks={p.openTaskSources} />
              </>
            )}
            {p.dueTasks.length > 0 && (
              <>
                {groups > 1 && <GroupLabel>Görevler</GroupLabel>}
                <TaskList tasks={p.dueTasks} today={p.today} mode="admin" />
              </>
            )}
            {p.mustDo.length > 0 && groups > 1 && <GroupLabel>Sistem</GroupLabel>}
            <OpsList items={p.mustDo} users={p.users} today={p.today}
              emptyText={groups > 0 ? '' : 'Bugün acil bir iş yok.'} />
            {p.upcomingTaskCount > 0 && (
              <Link href="/gorevler" className="flex items-center justify-between border-t border-[var(--color-border)] px-4 py-2.5 text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">
                {p.upcomingTaskCount} görev ileri tarihli <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>

          {/* Yapabiliriz */}
          <div className={PANEL}>
            <PanelHead title="Ne yapabiliriz" count={p.canDo.length} />
            <OpsList items={p.canDo} users={p.users} today={p.today} emptyText="Şu an öneri yok.">
              <MatchSuggestions users={p.users} today={p.today} openTasks={p.openTaskSources} />
            </OpsList>
          </div>

          {/* Yaptık */}
          <div className={PANEL}>
            <PanelHead title="Bugün ne yaptık" count={p.doneEvents.length + p.doneTasks.length} />
            {p.doneEvents.length === 0 && p.doneTasks.length === 0 ? (
              <p className="px-4 py-5 text-sm text-[var(--color-text-muted)]">Henüz kayıt yok.</p>
            ) : (
              <ul className="divide-y divide-[var(--color-border)]">
                {p.doneTasks.map((t) => (
                  <li key={t.id} className="flex items-start gap-3 px-4 py-2.5">
                    <span className="w-10 flex-shrink-0 pt-0.5 text-[11px] tabular-nums text-[var(--color-text-muted)]">
                      {t.done_at ? new Date(t.done_at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' }) : ''}
                    </span>
                    <p className="min-w-0 flex-1 text-sm text-[var(--color-text-primary)]">
                      <span className="text-[var(--color-success)]">✓</span> {t.title}
                      <span className="ml-1 text-xs text-[var(--color-text-muted)]">· {t.assignee?.full_name?.split(' ')[0]}</span>
                    </p>
                  </li>
                ))}
                {p.doneEvents.map((e) => (
                  <li key={e.key}>
                    <Link href={e.href} className="flex items-start gap-3 px-4 py-2.5 hover:bg-[var(--color-bg-tertiary)]">
                      <span className="w-10 flex-shrink-0 pt-0.5 text-[11px] tabular-nums text-[var(--color-text-muted)]">{e.time}</span>
                      <p className="min-w-0 flex-1 text-sm text-[var(--color-text-primary)]">
                        {e.who && <span className="font-medium">{e.who} </span>}
                        <span className="text-[var(--color-text-secondary)]">{e.text}</span>
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      <WeekBoard today={p.today} days={p.week.days} summary={p.week.summary} users={p.users} tasksMissing={p.tasksMissing} />

      <div className="grid gap-3 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className={`${PANEL} p-4`}>
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">Günün notu</h3>
            <div className="flex items-baseline gap-3 text-[11px]">
              {p.streak.streak > 0 && (
                <span className={p.streak.writtenToday ? 'text-[var(--color-success)]' : 'text-[var(--color-text-muted)]'}>
                  {p.streak.streak} gündür yazılıyor{p.streak.writtenToday ? '' : ' · bugün bekliyor'}
                </span>
              )}
              <Link href="/gunluk" className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">
                Tüm günler →
              </Link>
            </div>
          </div>
          <DaySummary today={p.today} metrics={p.metrics} journal={p.journal} draft={p.draft}
            yesterdayMetrics={p.yesterday.metrics} missingTable={p.reportsMissing} />
        </section>

        <div className="space-y-3">
          <section className={`${PANEL} p-4`}>
            <div className="mb-3 flex items-baseline justify-between">
              <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">Haftanın ritmi</h3>
              <span className="text-[11px] text-[var(--color-text-muted)]">bu hafta · 4 hafta ort.</span>
            </div>
            <ul className="space-y-2.5">
              {p.rhythm.map((r) => {
                const max = Math.max(r.thisWeek, r.average, 1);
                const behind = r.average >= 1 && r.thisWeek < Math.floor(r.expectedSoFar);
                return (
                  <li key={r.key}>
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="text-[var(--color-text-secondary)]">{r.label}</span>
                      <span className="tabular-nums">
                        <span className={behind ? 'text-[var(--color-warning)]' : 'text-[var(--color-text-primary)]'}>{r.thisWeek}</span>
                        <span className="text-xs text-[var(--color-text-muted)]"> / {String(r.average).replace('.', ',')}</span>
                      </span>
                    </div>
                    <div className="relative mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--color-bg-tertiary)]">
                      <div className="h-full rounded-full bg-[var(--color-accent)]" style={{ width: `${(r.thisWeek / max) * 100}%` }} />
                      <div className="absolute top-0 h-full w-0.5 bg-[var(--color-text-muted)]" style={{ left: `${Math.min((r.average / max) * 100, 99)}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <Link href="/finance" className={`${PANEL} grid grid-cols-3 divide-x divide-[var(--color-border)] hover:border-[var(--color-border-hover)]`}>
            {[
              { label: `${p.money.monthLabel} net`, value: p.money.net, tone: p.money.net >= 0 ? 'var(--color-success)' : 'var(--color-error)' },
              { label: 'Bize borçlu', value: p.money.receivable, tone: 'var(--color-text-primary)' },
              { label: 'Borcumuz', value: p.money.payable, tone: 'var(--color-text-primary)' },
            ].map((x) => (
              <div key={x.label} className="min-w-0 px-3 py-3">
                <p className="truncate text-[11px] text-[var(--color-text-muted)]">{x.label}</p>
                <p className="mt-1 truncate text-sm font-semibold tabular-nums" style={{ color: x.tone }}>{formatCurrency(x.value)}</p>
              </div>
            ))}
          </Link>
        </div>
      </div>
    </div>
  );
}
