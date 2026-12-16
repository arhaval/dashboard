'use client';

/**
 * Görev verme: boş form ("Görev ver" düğmesi) ya da sistem önerisiyle dolu form.
 * İkisi de aynı pencereyi açar.
 */

import * as React from 'react';
import { Plus } from 'lucide-react';
import { TaskForm, type AssignableUser, type TaskFormDefaults } from '@/components/tasks/task-form';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';

export function NewTaskButton({ users, today, defaults, compact = false }: {
  users: AssignableUser[]; today: string; defaults?: TaskFormDefaults;
  /** Tablo satırında yalnız + düğmesi. */
  compact?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const close = () => setOpen(false);
  return (
    <>
      {compact ? (
        <Button type="button" size="icon-sm" onClick={() => setOpen(true)} title="Ekipten birine görev ver" aria-label="Ekipten birine görev ver">
          <Plus className="h-4 w-4" />
        </Button>
      ) : (
        <Button type="button" onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Görev ver</Button>
      )}
      <Dialog open={open} onClose={close} title="Görev ver" description="Kime, ne, ne zamana kadar">
        <TaskForm users={users} today={today} defaults={defaults} onDone={close} onCancel={close} />
      </Dialog>
    </>
  );
}
