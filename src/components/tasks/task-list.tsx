'use client';

/**
 * Görev listesi — admin (kimde, iptal) ve ekip (kendi görevi) aynı bileşeni
 * kullanır. Daire düğmesi "Tamam"; tamamlanan görev üstü çizili kalır ve geri
 * açılabilir (yanlış tık telafi edilsin).
 */

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, ArrowUpRight, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { RowIndex } from '@/components/ui/row-index';
import { setTaskStatusAction } from '@/app/(dashboard)/gorevler/actions';
import { taskTiming, TASK_TIMING_LABEL, type Task, type TaskStatus } from '@/constants/tasks';

const TIMING_TONE: Record<string, string> = {
  OVERDUE: 'text-[var(--color-error)]',
  TODAY: 'text-[var(--color-warning)]',
  UPCOMING: 'text-[var(--color-text-muted)]',
  DONE: 'text-[var(--color-success)]',
  CANCELLED: 'text-[var(--color-text-muted)]',
};

function dueText(task: Task, today: string): string {
  const timing = taskTiming(task, today);
  const [, m, d] = task.due_date.split('-');
  if (timing === 'TODAY' || timing === 'DONE' || timing === 'CANCELLED') return TASK_TIMING_LABEL[timing];
  return `${TASK_TIMING_LABEL[timing]} · ${d}.${m}`;
}

function TaskRow({ task, today, mode, index }: { task: Task; today: string; mode: 'admin' | 'member'; index?: number }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);
  const done = task.status === 'DONE';
  const timing = taskTiming(task, today);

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
      <button
        type="button"
        disabled={pending}
        onClick={() => set(done ? 'OPEN' : 'DONE')}
        title={done ? 'Geri aç' : 'Tamamlandı olarak işaretle'}
        aria-label={done ? 'Geri aç' : 'Tamamlandı olarak işaretle'}
        className={cn(
          'mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border transition-colors disabled:opacity-50',
          done
            ? 'border-[var(--color-success)] bg-[var(--color-success)] text-[var(--color-bg-primary)]'
            : 'border-[var(--color-border-hover)] text-transparent hover:border-[var(--color-success)] hover:text-[var(--color-success)]'
        )}
      >
        <Check className="h-3.5 w-3.5" />
      </button>
      <div className="min-w-0 flex-1">
        <p className={cn('text-sm', done ? 'text-[var(--color-text-muted)] line-through' : 'text-[var(--color-text-primary)]')}>
          {task.title}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[var(--color-text-muted)]">
          {mode === 'admin' && <span className="text-[var(--color-text-secondary)]">{task.assignee?.full_name ?? '—'}</span>}
          <span className={TIMING_TONE[timing]}>{dueText(task, today)}</span>
          {task.notes && <span className="truncate">{task.notes}</span>}
        </p>
        {error && <p className="mt-1 text-xs text-[var(--color-error)]">{error}</p>}
      </div>
      <div className="flex flex-shrink-0 items-center gap-1">
        {task.link_href && !done && (
          <Link
            href={task.link_href}
            title="İşin yapıldığı sayfaya git"
            className="inline-flex h-7 items-center gap-1 rounded-[var(--radius-sm)] px-2 text-xs text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-tertiary)] hover:text-[var(--color-text-primary)]"
          >
            Git <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        )}
        {mode === 'admin' && !done && (
          <button
            type="button"
            disabled={pending}
            onClick={() => set('CANCELLED')}
            title="Görevi iptal et"
            aria-label="Görevi iptal et"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-muted)] hover:bg-[var(--color-bg-tertiary)] hover:text-[var(--color-error)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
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
