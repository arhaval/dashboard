'use client';

/**
 * "Görev ver" — boş görev formunu panel başlığının altında, tam genişlikte
 * açar (başlık satırı flex-wrap; form basis-full ile alt satıra iner).
 */

import * as React from 'react';
import { Plus } from 'lucide-react';
import { TaskForm, type AssignableUser } from '@/components/tasks/task-form';

export function NewTaskButton({ users, today }: { users: AssignableUser[]; today: string }) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex h-7 items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--color-accent)] px-2.5 text-xs font-medium text-white hover:bg-[var(--color-accent-hover)]"
      >
        <Plus className="h-3.5 w-3.5" /> Görev ver
      </button>
      {open && (
        <div className="basis-full pt-2">
          <TaskForm users={users} today={today} onDone={() => setOpen(false)} onCancel={() => setOpen(false)} />
        </div>
      )}
    </>
  );
}
