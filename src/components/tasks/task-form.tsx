'use client';

/**
 * Görev formu — satır içi açılır (modal yok; telefonda da rahat).
 * Hem "Görev ver" düğmesinden boş, hem sistem önerisinden dolu açılır.
 */

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { createTaskAction } from '@/app/(dashboard)/gorevler/actions';
import { TASK_TITLE_MAX } from '@/constants/tasks';

export interface AssignableUser {
  id: string;
  full_name: string;
}

export interface TaskFormDefaults {
  title?: string;
  assigneeId?: string | null;
  href?: string | null;
  sourceKey?: string | null;
  dueDate?: string;
}

export function TaskForm({
  users,
  today,
  defaults,
  onDone,
  onCancel,
}: {
  users: AssignableUser[];
  today: string;
  defaults?: TaskFormDefaults;
  onDone?: () => void;
  onCancel?: () => void;
}) {
  const router = useRouter();
  const [title, setTitle] = React.useState(defaults?.title ?? '');
  const [assignee, setAssignee] = React.useState(
    defaults?.assigneeId && users.some((u) => u.id === defaults.assigneeId) ? defaults.assigneeId : ''
  );
  const [due, setDue] = React.useState(defaults?.dueDate ?? today);
  const [notes, setNotes] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();
  const id = React.useId();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await createTaskAction({
        title,
        notes: notes || null,
        assignee_id: assignee,
        due_date: due,
        link_href: defaults?.href ?? null,
        source_key: defaults?.sourceKey ?? null,
      });
      if (!res.success) {
        setError(res.error ?? 'Görev eklenemedi');
        return;
      }
      setTitle('');
      setNotes('');
      router.refresh();
      onDone?.();
    });
  };

  return (
    <form
      onSubmit={submit}
      className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-sunken)] p-3"
    >
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-t`} required>Ne yapılacak</Label>
        <Input id={`${id}-t`} value={title} maxLength={TASK_TITLE_MAX} onChange={(e) => setTitle(e.target.value)}
          placeholder="Örn. Maç günü postunu hazırla" autoFocus={!defaults?.title} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-a`} required>Kime</Label>
          <Select id={`${id}-a`} value={assignee} onChange={(e) => setAssignee(e.target.value)}>
            <option value="" disabled>Kişi seç</option>
            {users.map((u) => <option key={u.id} value={u.id}>{u.full_name}</option>)}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-d`} required>Son tarih</Label>
          <Input id={`${id}-d`} type="date" value={due} min={today} onChange={(e) => setDue(e.target.value)} />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-n`}>Not</Label>
        <Input id={`${id}-n`} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="İsteğe bağlı" />
      </div>
      {error && <p className="text-xs text-[var(--color-error)]">{error}</p>}
      <div className="flex justify-end gap-2">
        {onCancel && <Button type="button" variant="ghost" size="sm" onClick={onCancel}>Vazgeç</Button>}
        <Button type="submit" size="sm" disabled={pending || !title.trim() || !assignee}>
          {pending ? 'Atanıyor…' : 'Görevi ver'}
        </Button>
      </div>
    </form>
  );
}
