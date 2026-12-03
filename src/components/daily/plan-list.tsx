'use client';

/**
 * Plan — akşam "Yarın ne yapacağız?" diye yazılan maddeler, ana ekranda.
 * Yapılmayan madde kaybolmaz: tiklenene, görev verilene ya da "Vazgeç"
 * denene kadar her gün burada kalır ("3 gündür bekliyor").
 */

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Check, UserPlus, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { planSourceKey, type BoardPlanItem, type PlanState } from '@/lib/day-journal';
import { setPlanItemStateAction } from '@/app/(dashboard)/gunluk/actions';
import { TaskForm, type AssignableUser } from '@/components/tasks/task-form';
import { RowIndex } from '@/components/ui/row-index';

const ICON_BTN =
  'flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-[var(--radius-md)] text-[var(--color-text-muted)] hover:bg-[var(--color-bg-tertiary)] hover:text-[var(--color-text-primary)]';

function PlanRow({
  item,
  users,
  today,
  taskOpen,
  index,
}: {
  item: BoardPlanItem;
  users: AssignableUser[];
  today: string;
  taskOpen?: { assigneeName: string; dueDate: string };
  index?: number | null;
}) {
  const router = useRouter();
  const [done, setDone] = React.useState(item.done);
  const [gone, setGone] = React.useState(false);
  const [assigning, setAssigning] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  const setState = (state: PlanState) =>
    startTransition(async () => {
      const before = { done, gone };
      setDone(state === 'done');
      setGone(state === 'dropped');
      setError(null);
      const res = await setPlanItemStateAction({ days: item.days, text: item.text, state });
      if (!res.success) {
        setDone(before.done);
        setGone(before.gone);
        setError(res.error ?? 'Kaydedilemedi');
      } else router.refresh();
    });

  if (gone) return null;

  const meta = taskOpen
    ? `Görevde: ${taskOpen.assigneeName} · ${taskOpen.dueDate.slice(8, 10)}.${taskOpen.dueDate.slice(5, 7)}`
    : !done && item.waitingDays > 0
      ? `${item.waitingDays} gündür bekliyor`
      : null;

  return (
    <li className="group px-4 py-2.5 transition-colors hover:bg-[var(--color-surface-sunken)]">
      <div className="flex items-start gap-3">
        <RowIndex n={index} />
        <button
          type="button"
          onClick={() => setState(done ? 'open' : 'done')}
          disabled={pending}
          title={done ? 'Yapılmadı olarak işaretle' : 'Yapıldı olarak işaretle'}
          aria-label={done ? 'Yapılmadı olarak işaretle' : 'Yapıldı olarak işaretle'}
          className={cn(
            'mt-[3px] flex h-[18px] w-[18px] flex-shrink-0 items-center justify-center rounded-[5px] border transition-colors',
            done
              ? 'border-[var(--color-success)] bg-[var(--color-success)] text-[var(--color-bg-primary)]'
              : 'border-[var(--color-border-hover)] hover:border-[var(--color-accent-light)]'
          )}
        >
          {done && <Check className="h-3 w-3" strokeWidth={3} />}
        </button>

        <div className="min-w-0 flex-1 pt-px">
          <p className={cn('text-sm leading-6', done ? 'text-[var(--color-text-muted)] line-through' : 'text-[var(--color-text-primary)]')}>
            {item.text}
          </p>
          {meta && (
            <p className={cn('text-xs', taskOpen ? 'text-[var(--color-accent-light)]' : 'text-[var(--color-warning)]')}>{meta}</p>
          )}
          {error && <p className="text-xs text-[var(--color-error)]">{error}</p>}
        </div>

        {!done && (
          <div className="-mr-1.5 flex items-center opacity-100 transition-opacity lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100">
            {!taskOpen && (
              <button type="button" onClick={() => setAssigning((v) => !v)} className={ICON_BTN}
                title="Ekipten birine görev olarak ver" aria-label="Görev olarak ver">
                <UserPlus className="h-4 w-4" />
              </button>
            )}
            <button type="button" onClick={() => setState('dropped')} disabled={pending} className={ICON_BTN}
              title="Vazgeç — artık gerekmiyor" aria-label="Vazgeç">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {assigning && (
        <div className="mt-3 pl-[30px]">
          <TaskForm
            users={users}
            today={today}
            defaults={{ title: item.text, sourceKey: planSourceKey(item.text) }}
            onDone={() => setAssigning(false)}
            onCancel={() => setAssigning(false)}
          />
        </div>
      )}
    </li>
  );
}

export function PlanList({
  items,
  users,
  today,
  openTasks,
  startAt,
}: {
  items: BoardPlanItem[];
  users: AssignableUser[];
  today: string;
  openTasks: Record<string, { assigneeName: string; dueDate: string }>;
  /** Verilirse satırlar bu sayıdan başlayarak numaralanır; null numarasız ama hizalı. */
  startAt?: number | null;
}) {
  const indexOf = (i: number) => (startAt === undefined ? undefined : startAt === null ? null : startAt + i);
  return (
    <ul className="divide-y divide-[var(--color-border)]">
      {items.map((it, i) => (
        <PlanRow key={it.text} item={it} users={users} today={today} taskOpen={openTasks[planSourceKey(it.text)]}
          index={indexOf(i)} />
      ))}
    </ul>
  );
}
