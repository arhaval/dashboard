'use client';

/** Fikirler sütununun tepesindeki satır: başlığı yaz, Enter'a bas, kart düşsün. */

import { useState } from 'react';
import { useActionTransition } from '@/hooks/use-action-transition';
import { Plus } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { createContent } from './queue-actions';

export function QuickAdd() {
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useActionTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = title.trim();
    if (!value || pending) return;
    start(async () => {
      const res = await createContent({ title: value });
      if (res.error) setError(res.error);
      else { setTitle(''); setError(null); }
    });
  }

  return (
    <form onSubmit={submit}>
      <div className="relative">
        <Plus className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-text-muted)]" />
        <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} readOnly={pending}
          placeholder="Fikir yaz, Enter'a bas" aria-label="Hızlı fikir ekle" className="h-9 pl-8 text-[13px]" />
      </div>
      {error && <p className="mt-1 text-xs text-[var(--color-error)]">{error}</p>}
    </form>
  );
}
