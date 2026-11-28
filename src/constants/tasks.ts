/**
 * Görevler — tipler ve sabitler (client/server ortak).
 * Tablo: tasks (migration 20261130).
 */

export const TASK_STATUSES = ['OPEN', 'DONE', 'CANCELLED'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_TITLE_MAX = 140;
export const TASK_NOTES_MAX = 1000;

export interface Task {
  id: string;
  title: string;
  notes: string | null;
  assignee_id: string;
  created_by: string | null;
  due_date: string;
  status: TaskStatus;
  done_at: string | null;
  link_href: string | null;
  source_key: string | null;
  created_at: string;
  updated_at: string;
  assignee?: { id: string; full_name: string; avatar_url: string | null } | null;
}

/** Görev ekranda hangi grupta durur. */
export type TaskTiming = 'OVERDUE' | 'TODAY' | 'UPCOMING' | 'DONE' | 'CANCELLED';

export function taskTiming(task: Pick<Task, 'status' | 'due_date'>, today: string): TaskTiming {
  if (task.status === 'DONE') return 'DONE';
  if (task.status === 'CANCELLED') return 'CANCELLED';
  if (task.due_date < today) return 'OVERDUE';
  if (task.due_date === today) return 'TODAY';
  return 'UPCOMING';
}

export const TASK_TIMING_LABEL: Record<TaskTiming, string> = {
  OVERDUE: 'Gecikti',
  TODAY: 'Bugün',
  UPCOMING: 'Yaklaşan',
  DONE: 'Tamamlandı',
  CANCELLED: 'İptal',
};

/** Sıralama: önce geciken, sonra bugün, sonra yaklaşan; kendi içinde tarihe göre. */
const TIMING_ORDER: Record<TaskTiming, number> = { OVERDUE: 0, TODAY: 1, UPCOMING: 2, DONE: 3, CANCELLED: 4 };

export function sortTasks<T extends Pick<Task, 'status' | 'due_date' | 'created_at'>>(tasks: T[], today: string): T[] {
  return [...tasks].sort(
    (a, b) =>
      TIMING_ORDER[taskTiming(a, today)] - TIMING_ORDER[taskTiming(b, today)] ||
      a.due_date.localeCompare(b.due_date) ||
      a.created_at.localeCompare(b.created_at)
  );
}
