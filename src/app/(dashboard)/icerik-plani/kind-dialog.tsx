'use client';

/** "Metin hazır"a geçerken içerik türünü sorar; seçilince kart yoluna devam eder. */

import { useState } from 'react';
import { useActionTransition } from '@/hooks/use-action-transition';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { KIND_OPTIONS, type ContentKind } from '@/lib/content-board';
import { cn } from '@/lib/utils';
import { updateContent } from './queue-actions';
import type { BoardCard } from './content-queue.constants';

interface KindDialogProps {
  card: BoardCard;
  onClose: () => void;
  /** Tür kaydedildi; kartın güncel hâliyle taşıma yeniden denenir. */
  onSaved: (card: BoardCard) => void;
}

export function KindDialog({ card, onClose, onSaved }: KindDialogProps) {
  const [kind, setKind] = useState<ContentKind | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useActionTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const res = await updateContent(card.id, { category: kind });
      if (res.error !== undefined) setError(res.error);
      else onSaved({ ...card, category: kind, updated_at: res.card.updated_at });
    });
  }

  return (
    <Dialog open onClose={onClose} title="Bu içerik ne tür?" description={card.title} className="sm:max-w-md">
      <form onSubmit={submit} className="space-y-4">
        <div role="radiogroup" aria-label="İçerik türü" className="grid grid-cols-2 gap-2">
          {KIND_OPTIONS.map((o) => (
            <label key={o.value} className={cn('flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-md)] border px-3 py-2.5 text-sm transition-colors',
              kind === o.value ? 'border-[var(--color-text-secondary)] text-[var(--color-text-primary)]' : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-hover)]')}>
              <input type="radio" name="tur" value={o.value} checked={kind === o.value} onChange={() => setKind(o.value)} />
              {o.label}
            </label>
          ))}
        </div>
        {error && <p role="alert" className="text-sm text-[var(--color-error)]">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>Vazgeç</Button>
          <Button type="submit" disabled={pending || !kind}>{pending ? 'Kaydediliyor…' : 'Kaydet ve taşı'}</Button>
        </div>
      </form>
    </Dialog>
  );
}
