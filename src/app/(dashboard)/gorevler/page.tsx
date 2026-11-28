/**
 * Görevler — Admin only.
 * Ekibe verilen bütün görevler: açık (geciken → bugün → yaklaşan),
 * tamamlanan ve iptal edilen. Yeni görev buradan ya da ana ekrandan verilir.
 */

import { ListChecks as PageIcon } from 'lucide-react';
import { redirect } from 'next/navigation';
import { PageShell } from '@/components/layout';
import { SegmentedControl } from '@/components/ui/tabs';
import { Pager } from '@/components/ui/pager';
import { paginate, parsePage } from '@/lib/paginate';
import { userService } from '@/services';
import { taskService } from '@/services/task.service';
import { sortTasks, type TaskStatus } from '@/constants/tasks';
import { todayTR } from '@/lib/utils/dates';
import { TaskList } from '@/components/tasks/task-list';
import { NewTaskButton } from '@/components/daily/new-task-button';
import { PANEL } from '@/components/daily/today-board';

export const dynamic = 'force-dynamic';

const VIEWS: { key: TaskStatus; label: string }[] = [
  { key: 'OPEN', label: 'Açık' },
  { key: 'DONE', label: 'Tamamlanan' },
  { key: 'CANCELLED', label: 'İptal' },
];

interface PageProps {
  searchParams: Promise<{ durum?: string; sayfa?: string }>;
}

export default async function GorevlerPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const user = await userService.getCurrentUser();
  if (!user) redirect('/login');
  if (user.role !== 'ADMIN') redirect('/');

  const view = VIEWS.find((v) => v.key === params.durum)?.key ?? 'OPEN';
  const today = todayTR();
  const [{ tasks, missingTable }, users] = await Promise.all([taskService.getAll(view), userService.getAll()]);

  const ordered = view === 'OPEN' ? sortTasks(tasks, today) : tasks;
  const paged = paginate(ordered, parsePage(params.sayfa));
  const assignable = users
    .filter((u) => u.is_active)
    .sort((a, b) => a.full_name.localeCompare(b.full_name, 'tr'))
    .map((u) => ({ id: u.id, full_name: u.full_name }));

  return (
    <PageShell icon={PageIcon} title="Görevler" description="Ekibe verilen işler: kim, ne, ne zamana kadar">
      {missingTable ? (
        <p className="rounded-[var(--radius-md)] border border-[var(--color-warning)] bg-[var(--color-warning-muted)] px-3 py-2 text-sm text-[var(--color-warning)]">
          Görevler için 20261130 migration&apos;ı uygulanmalı.
        </p>
      ) : (
        <div className={PANEL}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] px-4 py-3">
            <SegmentedControl
              items={VIEWS.map((v) => ({ key: v.key, label: v.label, href: `/gorevler?durum=${v.key}`, active: v.key === view }))}
            />
            <NewTaskButton users={assignable} today={today} />
          </div>
          <TaskList tasks={paged.rows} today={today} mode="admin"
            emptyText={view === 'OPEN' ? 'Açık görev yok.' : 'Kayıt yok.'} />
          <div className="px-4 pb-3">
            <Pager paged={paged} basePath="/gorevler" params={params} label="görev" />
          </div>
        </div>
      )}
    </PageShell>
  );
}
