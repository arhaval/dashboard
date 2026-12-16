/**
 * Görevler — Admin only.
 * Ekibe verilen bütün görevler: açık (geciken → bugün → yaklaşan),
 * tamamlanan ve iptal edilen. Yeni görev buradan ya da ana ekrandan verilir.
 */

import { redirect } from 'next/navigation';
import { PageShell } from '@/components/layout';
import { ChevronRight, ListChecks } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterLink } from '@/components/ui/filter-chip';
import { Tabs } from '@/components/ui/tabs';
import { Pager } from '@/components/ui/pager';
import { paginate, parsePage } from '@/lib/paginate';
import { userService } from '@/services';
import { taskService } from '@/services/task.service';
import { sortTasks, taskTiming, TASK_TIMING_LABEL, type TaskStatus, type TaskTiming } from '@/constants/tasks';
import { todayTR } from '@/lib/utils/dates';
import { TaskList } from '@/components/tasks/task-list';
import { NewTaskButton } from '@/components/daily/new-task-button';

export const dynamic = 'force-dynamic';

const VIEWS: { key: TaskStatus; label: string }[] = [
  { key: 'OPEN', label: 'Açık' },
  { key: 'DONE', label: 'Tamamlanan' },
  { key: 'CANCELLED', label: 'İptal' },
];

/** Açık görevlerin grupları, önem sırasıyla. */
const GROUPS: { timing: TaskTiming; color: string }[] = [
  { timing: 'OVERDUE', color: 'var(--color-error)' },
  { timing: 'TODAY', color: 'var(--color-warning)' },
  { timing: 'UPCOMING', color: 'var(--color-info)' },
  { timing: 'DONE', color: 'var(--color-success)' },
  { timing: 'CANCELLED', color: 'var(--color-text-muted)' },
];

interface PageProps {
  searchParams: Promise<{ durum?: string; kisi?: string; sayfa?: string }>;
}

export default async function GorevlerPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const user = await userService.getCurrentUser();
  if (!user) redirect('/login');
  if (user.role !== 'ADMIN') redirect('/');

  const view = VIEWS.find((v) => v.key === params.durum)?.key ?? 'OPEN';
  const today = todayTR();
  const [{ tasks: all, missingTable }, users] = await Promise.all([taskService.getAll(), userService.getAll()]);

  const inView = all.filter((t) => t.status === view);
  const people = [...new Map(inView.map((t) => [t.assignee_id, t.assignee?.full_name ?? 'Kimse'])).entries()]
    .map(([id, name]) => ({ id, name: name.split(' ')[0], count: inView.filter((t) => t.assignee_id === id).length }))
    .sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  const person = people.find((p) => p.id === params.kisi)?.id;
  const tasks = person ? inView.filter((t) => t.assignee_id === person) : inView;

  const ordered = view === 'OPEN' ? sortTasks(tasks, today) : [...tasks].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  const paged = paginate(ordered, parsePage(params.sayfa));
  const groups = GROUPS
    .map((g) => ({
      ...g,
      rows: paged.rows.filter((t) => taskTiming(t, today) === g.timing),
      total: ordered.filter((t) => taskTiming(t, today) === g.timing).length,
    }))
    .filter((g) => g.rows.length > 0);
  const assignable = users
    .filter((u) => u.is_active)
    .sort((a, b) => a.full_name.localeCompare(b.full_name, 'tr'))
    .map((u) => ({ id: u.id, full_name: u.full_name }));

  return (
    <PageShell title="Görevler" description="Ekibe verilen işler: kim, ne, ne zamana kadar"
      actions={!missingTable && <NewTaskButton users={assignable} today={today} />}>
      {missingTable ? (
        <p className="rounded-[var(--radius-md)] bg-[var(--color-warning-muted)] px-3 py-2 text-sm text-[var(--color-warning)]">
          Görevler için 20261130 migration&apos;ı uygulanmalı.
        </p>
      ) : (
        <div className="space-y-4">
          <Tabs items={VIEWS.map((v) => ({
            key: v.key, label: v.label, href: `/gorevler?durum=${v.key}`, active: v.key === view,
            count: all.filter((t) => t.status === v.key).length,
          }))} />
          {people.length > 1 && (
            <nav aria-label="Kişiye göre süz" className="flex flex-wrap gap-2">
              <FilterLink href={`/gorevler?durum=${view}`} active={!person}>Tümü</FilterLink>
              {people.map((p) => (
                <FilterLink key={p.id} href={`/gorevler?durum=${view}&kisi=${p.id}`} active={p.id === person} count={p.count}>{p.name}</FilterLink>
              ))}
            </nav>
          )}
          {groups.map((g) => (
            <details key={g.timing} open className="surface-card group overflow-hidden">
              <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 [&::-webkit-details-marker]:hidden">
                <ChevronRight className="h-4 w-4 text-[var(--color-text-primary)] transition-transform group-open:rotate-90" />
                <span className="inline-flex items-center gap-2 rounded-full bg-[var(--color-bg-tertiary)] px-2.5 py-0.5 text-[13px] text-[var(--color-text-primary)]">
                  <i className="h-1.5 w-1.5 rounded-full" style={{ background: g.color }} aria-hidden /> {TASK_TIMING_LABEL[g.timing]}
                </span>
                <span className="text-[13px] tabular-nums text-[var(--color-text-muted)]">{g.total}</span>
              </summary>
              <div className="border-t border-[var(--color-border)]"><TaskList tasks={g.rows} today={today} mode="admin" /></div>
            </details>
          ))}
          {groups.length === 0 && (
            <EmptyState icon={ListChecks} title={view === 'OPEN' ? 'Açık görev yok' : 'Kayıt yok'}
              text={view === 'OPEN' ? 'Ekibe iş vermek için sağ üstteki düğmeyi kullan. Verilen görev kişinin ana sayfasında görünür.' : 'Bu durumda görev bulunmuyor.'} />
          )}
          <Pager paged={paged} basePath="/gorevler" params={params} label="görev" />
        </div>
      )}
    </PageShell>
  );
}
