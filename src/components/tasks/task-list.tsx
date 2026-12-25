'use client';

/**
 * Görev listesi — admin (kimde, iptal) ve ekip (kendi görevi) aynı bileşeni
 * kullanır. Daire düğmesi "Tamam"; tamamlanan görev üstü çizili kalır ve geri
 * açılabilir (yanlış tık telafi edilsin).
 */

import * as React from 'react';
import { useActionTransition } from '@/hooks/use-action-transition';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, Clock, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { RowIndex } from '@/components/ui/row-index';
import { setTaskStatusAction } from '@/app/(dashboard)/gorevler/actions';
import { taskTiming, TASK_TIMING_LABEL, type Task, type TaskStatus, type TaskTiming } from '@/constants/tasks';
import { Button, buttonClass } from '@/components/ui/button';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { navItemFor } from '@/components/layout/nav-config';
import { CheckToggle } from '@/components/ui/check-toggle';

const TIMING_TONE: Record<TaskTiming, BadgeTone> = {
  OVERDUE: 'error', TODAY: 'warning', UPCOMING: 'success', DONE: 'success', CANCELLED: 'neutral',
};

/** Başlığın altındaki küçük bilgi hapı. */
const TAG = 'inline-flex max-w-full items-center gap-1.5 rounded-full bg-[var(--color-bg-tertiary)] px-2 py-0.5 text-[11px] text-[var(--color-text-secondary)]';

const dateText = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', timeZone: 'UTC' });

function TaskRow({ task, today, mode, index }: { task: Task; today: string; mode: 'admin' | 'member'; index?: number }) {
  const router = useRouter();
  const [pending, startTransition] = useActionTransition();
  const [error, setError] = React.useState<string | null>(null);
  const done = task.status === 'DONE';
  const timing = taskTiming(task, today);
  const page = task.link_href ? navItemFor(task.link_href) : undefined;

  const set = (status: TaskStatus) =>
    startTransition(async () => {
      setError(null);
      const res = await setTaskStatusAction({ id: task.id, status });
      if (!res.success) setError(res.error ?? 'Kaydedilemedi');
      else router.refresh();
    });

  return (
    <li className="flex items-start gap-3 px-4 py-3">
      <RowIndex n={index} />
      <CheckToggle checked={done} label={done ? 'Geri aç' : 'Tamamlandı olarak işaretle'} onClick={() => set(done ? 'OPEN' : 'DONE')} disabled={pending} className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <p className={cn('text-sm', done ? 'text-[var(--color-text-muted)] line-through' : 'text-[var(--color-text-primary)]')}>
          {task.title}
        </p>
        <p className="mt-2 flex flex-wrap items-center gap-1.5">
          <Badge size="sm" tone={TIMING_TONE[timing]} className="px-2">{TASK_TIMING_LABEL[timing]}</Badge>
          <span className={TAG}><Clock className="h-3 w-3" /> {dateText(task.due_date)}</span>
          {mode === 'admin' && <span className={TAG}>{task.assignee?.full_name ?? 'Kimse'}</span>}
          {page && <span className={TAG}>{page.label}</span>}
          {task.notes && <span className="min-w-0 truncate text-xs text-[var(--color-text-muted)]">{task.notes}</span>}
        </p>
        {error && <p className="mt-1 text-xs text-[var(--color-error)]">{error}</p>}
      </div>
      <div className="flex flex-shrink-0 items-center gap-1">
        {task.link_href && !done && (
          <Link
            href={task.link_href}
            title="İşin yapıldığı sayfaya git"
            className={buttonClass({ variant: 'ghost', size: 'xs' })}
          >
            Git <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        )}
        {mode === 'admin' && !done && (
          <Button
            type="button"
            disabled={pending}
            onClick={() => set('CANCELLED')}
            title="Görevi iptal et"
            aria-label="Görevi iptal et"
            variant="danger" size="icon-sm"
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>
    </li>
  );
}

export function TaskList({
  tasks,
  today,
  mode,
  emptyText = 'Görev yok.',
  startAt,
}: {
  tasks: Task[];
  today: string;
  mode: 'admin' | 'member';
  emptyText?: string;
  /** Verilirse satırlar bu sayıdan başlayarak numaralanır. */
  startAt?: number;
}) {
  if (!tasks.length) return <p className="px-4 py-5 text-sm text-[var(--color-text-muted)]">{emptyText}</p>;
  return (
    <ul className="divide-y divide-[var(--color-border)]">
      {tasks.map((t, i) => (
        <TaskRow key={t.id} task={t} today={today} mode={mode} index={startAt == null ? undefined : startAt + i} />
      ))}
    </ul>
  );
}
