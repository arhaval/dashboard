/**
 * Ana ekran "Bugün" panosunun verisi — ham listelerden TodayBoardProps.
 * Hesabın kendisi lib/daily-ops.ts'te; burası yalnızca birleştirir
 * (kimin ne yaptığı satırları, görev grupları, para şeridi).
 */

import { contentHref } from '@/lib/content-board';
import {
  buildCanDo,
  buildDayMetrics,
  buildMustDo,
  buildRhythm,
  type OpsWorkItem,
} from '@/lib/daily-ops';
import { sortTasks, taskTiming, type Task } from '@/constants/tasks';
import { formatCurrency, getWorkTypeLabel } from '@/lib/utils';
import { addDaysISO, trDayOf } from '@/lib/utils/dates';
import { boardPlan, didDraft, journalStreak } from '@/lib/day-journal';
import { buildWeek } from '@/lib/week-plan';
import type { ContentPlan, Transaction, User, WorkItem } from '@/types';
import type { ContentQueueItem } from './icerik-plani/content-queue.constants';
import { toJournalDay, type DailyReport } from '@/services/daily-report.service';
import type { PnlSummary, Payables, Receivables } from '@/services/finance-overview.service';
import type { TodayBoardProps } from '@/components/daily/today-board';
import type { DoneEvent } from '@/components/daily/done-timeline';
import { TR_MONTHS } from '@/components/dashboard/utils';

export interface TodayBoardInput {
  today: string;
  users: User[];
  workItems: WorkItem[];
  content: ContentQueueItem[];
  streamPlans: ContentPlan[];
  tasks: Task[];
  tasksMissing: boolean;
  reports: DailyReport[];
  reportsMissing: boolean;
  /** Not yazılmış günler — seri sayacı. */
  writtenDates: string[];
  todayTransactions: Transaction[];
  pnl: PnlSummary;
  payables: Payables;
  receivables: Receivables;
}

const TR_LONG = new Intl.DateTimeFormat('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const hhmm = (ts: string) =>
  new Date(ts).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' });
const first = (n: string | null | undefined) => (n ?? '').split(' ')[0] || null;

function workText(w: WorkItem): string {
  if (w.work_type === 'STREAM') {
    const maps = w.map_count ? ` · ${w.map_count} harita` : '';
    return `yayın girdi: ${w.match_name ?? 'Yayın'}${maps}`;
  }
  return `${getWorkTypeLabel(w.work_type).toLocaleLowerCase('tr-TR')} girdi: ${w.content_name ?? '—'}`;
}

export function buildTodayBoard(input: TodayBoardInput): TodayBoardProps {
  const { today } = input;
  const users = input.users
    .filter((u) => u.is_active)
    .sort((a, b) => a.full_name.localeCompare(b.full_name, 'tr'))
    .map((u) => ({ id: u.id, full_name: u.full_name }));

  const workItems = input.workItems as unknown as OpsWorkItem[];
  const rhythm = buildRhythm({ today, workItems, content: input.content });

  // Görevler
  const open = input.tasks.filter((t) => t.status === 'OPEN');
  const dueTasks = sortTasks(open.filter((t) => taskTiming(t, today) !== 'UPCOMING'), today);
  const doneTasks = input.tasks
    .filter((t) => t.status === 'DONE' && t.done_at && trDayOf(t.done_at) === today)
    .sort((a, b) => (b.done_at ?? '').localeCompare(a.done_at ?? ''));
  const openTaskSources = Object.fromEntries(
    open
      .filter((t) => t.source_key)
      .map((t) => [t.source_key as string, { assigneeName: first(t.assignee?.full_name) ?? '—', dueDate: t.due_date }])
  );

  const overdueSponsors = input.receivables.sponsors.filter((s) => s.overdue);
  const mustDo = buildMustDo({
    today,
    workItems,
    content: input.content,
    streamPlans: input.streamPlans,
    tasks: input.tasks,
    sponsorOverdue: { count: overdueSponsors.length, amount: overdueSponsors.reduce((s, x) => s + x.amount, 0) },
  });
  const canDo = buildCanDo({ today, content: input.content, streamPlans: input.streamPlans, rhythm, tasks: input.tasks });

  // Bugün ne yaptık
  const events: (DoneEvent & { sort: string })[] = [];
  for (const w of input.workItems) {
    if (trDayOf(w.created_at) !== today) continue;
    events.push({ key: `w-${w.id}`, sort: w.created_at, time: hhmm(w.created_at), who: first(w.user?.full_name), text: workText(w), href: '/work-items' });
  }
  for (const c of input.content) {
    if (c.status === 'YAYINLANDI' && c.published_date === today) {
      events.push({ key: `p-${c.id}`, sort: c.updated_at, time: hhmm(c.updated_at), who: null, text: `“${c.title}” yayınlandı`, href: contentHref(c.id) });
    } else if (trDayOf(c.created_at) === today) {
      const who = input.users.find((u) => u.id === c.created_by)?.full_name;
      events.push({ key: `c-${c.id}`, sort: c.created_at, time: hhmm(c.created_at), who: first(who), text: `“${c.title}” içerik hattına ekledi`, href: contentHref(c.id) });
    }
  }
  for (const t of input.todayTransactions) {
    const ts = t.created_at ?? `${today}T09:00:00+03:00`;
    events.push({
      key: `t-${t.id}`,
      sort: ts,
      time: hhmm(ts),
      who: null,
      text: `${formatCurrency(Number(t.amount))} ${t.type === 'INCOME' ? 'gelir' : 'gider'}${t.description ? ` · ${t.description}` : ''}`,
      href: '/finance',
    });
  }
  events.sort((a, b) => b.sort.localeCompare(a.sort));

  const metrics = buildDayMetrics({
    day: today,
    workItems: input.workItems,
    content: input.content,
    tasks: input.tasks,
    transactions: input.todayTransactions.map((t) => ({ type: t.type, amount: Number(t.amount) })),
  });

  const todayReport = input.reports.find((r) => r.report_date === today);
  const yesterdayDate = addDaysISO(today, -1);
  const yesterdayReport = input.reports.find((r) => r.report_date === yesterdayDate);
  const yesterday = yesterdayReport ? toJournalDay(yesterdayReport) : null;

  const [y, m, d] = today.split('-').map(Number);
  return {
    today,
    todayLabel: TR_LONG.format(new Date(Date.UTC(y, m - 1, d))),
    users,
    tasksMissing: input.tasksMissing,
    dueTasks,
    doneTasks,
    upcomingTaskCount: open.length - dueTasks.length,
    mustDo,
    canDo,
    openTaskSources,
    doneEvents: events.map((e) => ({ key: e.key, time: e.time, who: e.who, text: e.text, href: e.href })),
    metrics,
    journal: {
      note: todayReport?.note ?? null,
      learned: todayReport?.learned ?? null,
      plan: todayReport?.plan ?? [],
    },
    draft: didDraft([
      ...doneTasks.map((t) => ({ who: first(t.assignee?.full_name), text: `görevi bitirdi: ${t.title}` })),
      ...[...events].reverse(),
    ]),
    streak: journalStreak(input.writtenDates, today),
    plan: boardPlan(input.reports.map(toJournalDay), today),
    week: buildWeek({
      today,
      streamPlans: input.streamPlans,
      content: input.content,
      tasks: input.tasks,
      tomorrowPlan: todayReport?.plan ?? [],
    }),
    yesterday: { date: yesterdayDate, metrics: yesterday?.metrics ?? null },
    reportsMissing: input.reportsMissing,
    rhythm,
    money: {
      net: input.pnl.current.net,
      receivable: input.receivables.totalClients + input.receivables.totalSponsors + input.receivables.totalExpected,
      payable: input.payables.totalReady + input.payables.totalAwaiting + input.payables.totalPlanned,
      monthLabel: TR_MONTHS[m - 1],
    },
  };
}
