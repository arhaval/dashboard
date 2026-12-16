/**
 * "Bugünün odağı" — ana ekranın baş kartı.
 * Açık işler tek bir öncelik sırasında numaralanır (01, 02…): önce akşamdan
 * kalan plan, sonra bugün biten/geciken görevler. Sistemin gördüğü işler ayrı
 * tabloda (signals-table.tsx). Biten plan maddeleri sona iner. Başlıktaki parçalı çubuk günün
 * ilerlemesini gösterir: her parça bir iş, yeşil olanlar bitti.
 */

import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { planSourceKey, type BoardPlanItem } from '@/lib/day-journal';
import type { Task } from '@/constants/tasks';
import type { AssignableUser } from '@/components/tasks/task-form';
import { TaskList } from '@/components/tasks/task-list';
import { PANEL, GroupLabel } from './board-parts';
import { PlanList } from './plan-list';

/** Bundan fazla iş varsa parçalar yerine tek düz çubuk çizilir. */
const MAX_SEGMENTS = 16;

export interface FocusPanelProps {
  today: string;
  users: AssignableUser[];
  plan: BoardPlanItem[];
  dueTasks: Task[];
  doneTaskCount: number;
  upcomingTaskCount: number;
  openTaskSources: Record<string, { assigneeName: string; dueDate: string }>;
}

function Progress({ done, open }: { done: number; open: number }) {
  const total = done + open;
  if (total === 0) return null;
  if (total > MAX_SEGMENTS) {
    return (
      <div className="h-1 overflow-hidden rounded-full bg-[var(--color-bg-tertiary)]" aria-hidden>
        <div className="h-full bg-[var(--color-success)]" style={{ width: `${(done / total) * 100}%` }} />
      </div>
    );
  }
  return (
    <div className="flex gap-1" aria-hidden>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={cn('h-1 flex-1 rounded-full', i < done ? 'bg-[var(--color-success)]' : 'bg-[var(--color-bg-tertiary)]')} />
      ))}
    </div>
  );
}

export function FocusPanel(p: FocusPanelProps) {
  const planOpen = p.plan.filter((x) => !x.done);
  const planDone = p.plan.filter((x) => x.done);
  // Görev verilmiş plan maddesi görevlerde de sayılabilir — sayaçta iki kez sayma.
  const planUnassigned = planOpen.filter((x) => !p.openTaskSources[planSourceKey(x.text)]).length;
  const open = planUnassigned + p.dueTasks.length;
  const done = planDone.length + p.doneTaskCount;
  const both = planOpen.length > 0 && p.dueTasks.length > 0;
  const taskStart = 1 + planOpen.length;

  return (
    <div className={PANEL}>
      <div className="space-y-4 border-b border-[var(--color-border)] px-4 pb-4 pt-3.5">
        <h3 className="text-sm text-[var(--color-text-secondary)]">Bugünün odağı</h3>
        <div className="flex items-end justify-between gap-4">
          <p className="flex items-baseline gap-2">
            <span className="text-[34px] leading-none tabular-nums text-[var(--color-text-primary)]">{open}</span>
            <span className="text-sm text-[var(--color-text-secondary)]">{open === 0 ? 'açık iş yok' : 'iş kaldı'}</span>
          </p>
          {done + open > 0 && (
            <p className="text-right text-xs text-[var(--color-text-muted)]">
              <span className="tabular-nums text-[var(--color-success)]">{done}</span> / <span className="tabular-nums">{done + open}</span> tamam
            </p>
          )}
        </div>
        <Progress done={done} open={open} />
      </div>

      {planOpen.length > 0 && (
        <>
          {both && <GroupLabel>Plan</GroupLabel>}
          <PlanList items={planOpen} users={p.users} today={p.today} openTasks={p.openTaskSources} startAt={1} />
        </>
      )}
      {p.dueTasks.length > 0 && (
        <>
          {both && <GroupLabel>Görevler</GroupLabel>}
          <TaskList tasks={p.dueTasks} today={p.today} mode="admin" startAt={taskStart} />
        </>
      )}
      {planOpen.length === 0 && p.dueTasks.length === 0 && (
        <p className="px-4 py-5 text-sm text-[var(--color-text-muted)]">Bugün için plan ya da görev yok.</p>
      )}

      {planDone.length > 0 && (
        <>
          <GroupLabel>Bitti</GroupLabel>
          <PlanList items={planDone} users={p.users} today={p.today} openTasks={p.openTaskSources} startAt={null} />
        </>
      )}
      {p.upcomingTaskCount > 0 && (
        <Link href="/gorevler" className="flex items-center justify-between border-t border-[var(--color-border)] px-4 py-2.5 text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">
          {p.upcomingTaskCount} görev ileri tarihli <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      )}
    </div>
  );
}
