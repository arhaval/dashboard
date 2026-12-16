/**
 * Haftanın planı — ana ekranın "Bu hafta" panosu (saf mantık).
 *
 * Bugünden başlayan 7 gün; her güne o güne tarihlenmiş her şey düşer:
 *   STREAM  planlı yayın (content_plans)
 *   CONTENT yayın tarihi o gün olan içerik (content_queue.planned_date)
 *   TASK    son günü o gün olan açık görev
 *   PLAN    akşam "Yarın ne yapacağız?" diye yazılanlar → yarının sütunu
 * Maçlar tarayıcıdan okunduğu için bileşende eklenir (MATCH).
 *
 * Amaç boşluğu göstermek: yayın planlanmamış gün, içerik çıkmayan hafta.
 */

import { addDaysISO } from '@/lib/utils/dates';
import { contentHref, stageLabel } from '@/lib/content-board';
import type { ContentQueueItem } from '@/app/(dashboard)/icerik-plani/content-queue.constants';
import type { Task } from '@/constants/tasks';
import type { PlanItem } from '@/lib/day-journal';

export const WEEK_DAYS = 7;

export type WeekItemKind = 'STREAM' | 'SHOOT' | 'CONTENT' | 'TASK' | 'PLAN' | 'MATCH';

export interface WeekItem {
  key: string;
  kind: WeekItemKind;
  title: string;
  /** Kim (ilk ad) ya da ek bilgi (aşama, saat). */
  meta: string | null;
  href: string;
}

export interface WeekDay {
  date: string;
  items: WeekItem[];
}

export interface WeekPlanStream {
  id: string;
  title: string;
  planned_date: string;
  assignee?: { full_name: string } | null;
}

export interface WeekSummary {
  streams: number;
  content: number;
  tasks: number;
  /** Planlı yayın olmayan günler (bugün hariç). */
  noStreamDays: string[];
  /** Hiçbir şey olmayan günler. */
  emptyDays: string[];
  /** Yarın için akşam plan yazıldı mı. */
  tomorrowPlanned: boolean;
}

const first = (n: string | null | undefined) => (n ?? '').split(' ')[0] || null;

export function buildWeek(input: {
  today: string;
  streamPlans: WeekPlanStream[];
  content: ContentQueueItem[];
  tasks: Task[];
  /** Bugün yazılan "yarın" maddeleri. */
  tomorrowPlan: PlanItem[];
}): { days: WeekDay[]; summary: WeekSummary } {
  const { today } = input;
  const dates = Array.from({ length: WEEK_DAYS }, (_, i) => addDaysISO(today, i));
  const last = dates[dates.length - 1];
  const byDate = new Map<string, WeekItem[]>(dates.map((d) => [d, []]));
  const push = (date: string, item: WeekItem) => byDate.get(date)?.push(item);
  const inWeek = (d: string | null | undefined): d is string => Boolean(d && d >= today && d <= last);

  for (const p of input.streamPlans) {
    if (!inWeek(p.planned_date)) continue;
    push(p.planned_date, { key: `s-${p.id}`, kind: 'STREAM', title: p.title, meta: first(p.assignee?.full_name), href: '/work-items/planla' });
  }
  for (const c of input.content) {
    if (c.stage === 'YAYINLANDI') continue;
    if (c.stage === 'CEKIM_PLANLANDI' && inWeek(c.shoot_date)) {
      push(c.shoot_date, { key: `x-${c.id}`, kind: 'SHOOT', title: c.title, meta: 'Çekim', href: contentHref(c.id) });
    }
    if (!inWeek(c.planned_date)) continue;
    push(c.planned_date, { key: `c-${c.id}`, kind: 'CONTENT', title: c.title, meta: stageLabel(c.stage), href: contentHref(c.id) });
  }
  for (const t of input.tasks) {
    if (t.status !== 'OPEN' || !inWeek(t.due_date)) continue;
    push(t.due_date, { key: `t-${t.id}`, kind: 'TASK', title: t.title, meta: first(t.assignee?.full_name), href: t.link_href ?? '/gorevler' });
  }
  const tomorrow = dates[1];
  input.tomorrowPlan
    .filter((p) => !p.done && !p.dropped)
    .forEach((p, i) => push(tomorrow, { key: `p-${i}`, kind: 'PLAN', title: p.text, meta: null, href: '/gunluk' }));

  const days = dates.map((date) => ({ date, items: byDate.get(date) ?? [] }));
  const count = (k: WeekItemKind) => days.reduce((n, d) => n + d.items.filter((i) => i.kind === k).length, 0);
  return {
    days,
    summary: {
      streams: count('STREAM'),
      content: count('CONTENT'),
      tasks: count('TASK'),
      noStreamDays: days.slice(1).filter((d) => !d.items.some((i) => i.kind === 'STREAM')).map((d) => d.date),
      emptyDays: days.slice(1).filter((d) => d.items.length === 0).map((d) => d.date),
      tomorrowPlanned: input.tomorrowPlan.some((p) => !p.dropped),
    },
  };
}
