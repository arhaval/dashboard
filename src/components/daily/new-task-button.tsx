'use client';

/**
 * "Görev ver" — boş görev formunu panel başlığının altında, tam genişlikte
 * açar (başlık satırı flex-wrap; form basis-full ile alt satıra iner).
 */

import * as React from 'react';
import { Plus } from 'lucide-react';
import { TaskForm, type AssignableUser } from '@/components/tasks/task-form';
import { Button } from '@/components/ui/button';

export function NewTaskButton({ users, today }: { users: AssignableUser[]; today: string }) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <Button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        variant="default" size="xs"
      >
        <Plus className="h-3.5 w-3.5" /> Görev ver
      </Button>
      {open && (
        <div className="basis-full pt-2">
          <TaskForm users={users} today={today} onDone={() => setOpen(false)} onCancel={() => setOpen(false)} />
        </div>
      )}
    </>
  );
}
