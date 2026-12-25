'use client';

/** "Çekim planlandı"ya taşırken çekim gününü sorar. Yayın tarihi etkilenmez. */

import { useState } from 'react';
import { useActionTransition } from '@/hooks/use-action-transition';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { moveContent } from './queue-actions';
import type { BoardCard } from './content-queue.constants';

export function ShootDateDialog({ card, today, onClose }: { card: BoardCard; today: string; onClose: () => void }) {
  const [date, setDate] = useState(today);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useActionTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const res = await moveContent(card.id, 'CEKIM_PLANLANDI', { shootDate: date });
      if (res.error) setError(res.error);
      else onClose();
    });
  }

  return (
    <Dialog open onClose={onClose} title="Çekim ne zaman?" description={card.title} className="sm:max-w-sm">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <Label htmlFor="cekim-tarihi" className="mb-1.5 block">Çekim tarihi</Label>
          <Input id="cekim-tarihi" data-autofocus type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        {error && <p role="alert" className="text-sm text-[var(--color-error)]">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>Vazgeç</Button>
          <Button type="submit" disabled={pending || !date}>{pending ? 'Taşınıyor…' : 'Çekimi planla'}</Button>
        </div>
      </form>
    </Dialog>
  );
}
