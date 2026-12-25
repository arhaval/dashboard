'use client';

/** Toplu çekim planlama: hazır metinlerden seç, günü ver, hepsi birden "Çekim planlandı"ya geçsin. */

import { useState } from 'react';
import { useActionTransition } from '@/hooks/use-action-transition';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { canPlanShoot, compareCards, contentNo, speechDuration } from '@/lib/content-board';
import { addDaysISO } from '@/lib/utils/dates';
import { ContentTags } from './content-tags';
import { planShoots } from './queue-actions';
import type { BoardCard } from './content-queue.constants';

export function PlanShootsDialog({ cards, today, onClose }: { cards: BoardCard[]; today: string; onClose: () => void }) {
  const ready = cards.filter(canPlanShoot).sort(compareCards);
  const stock = cards.filter((c) => c.stage === 'METIN_HAZIR' && !canPlanShoot(c)).length;
  const [chosen, setChosen] = useState<string[]>([]);
  const [date, setDate] = useState(() => addDaysISO(today, 1));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useActionTransition();
  const picked = ready.filter((c) => chosen.includes(c.id));
  const allPicked = ready.length > 0 && picked.length === ready.length;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const res = await planShoots({ ids: picked.map((c) => c.id), date });
      if (res.error) setError(res.error);
      else onClose();
    });
  }

  return (
    <Dialog open onClose={onClose} title="Çekim planla" description="Çekilecek metinleri seç; hepsi aynı güne planlanır.">
      {ready.length === 0 ? (
        <p className="py-8 text-center text-sm text-[var(--color-text-muted)]">
          Çekim bekleyen hazır metin yok.{stock > 0 && ` ${stock} stok metin doğrudan kurguya geçer.`}
        </p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div className="sm:max-w-48">
            <Label htmlFor="toplu-cekim" className="mb-1.5 block">Çekim tarihi</Label>
            <Input id="toplu-cekim" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-[var(--color-text-secondary)]">Hazır metinler</p>
              <Button type="button" variant="ghost" size="sm" onClick={() => setChosen(allPicked ? [] : ready.map((c) => c.id))}>
                {allPicked ? 'Seçimi kaldır' : 'Hepsini seç'}
              </Button>
            </div>
            <ul className="max-h-[44dvh] divide-y divide-[var(--color-border)] overflow-y-auto rounded-[var(--radius-md)] border border-[var(--color-border)]">
              {ready.map((c) => (
                <li key={c.id}>
                  <label className="flex cursor-pointer items-start gap-3 px-3 py-2.5 hover:bg-[var(--color-bg-tertiary)]">
                    <input type="checkbox" checked={chosen.includes(c.id)} className="mt-0.5 shrink-0"
                      onChange={(e) => setChosen((prev) => (e.target.checked ? [...prev, c.id] : prev.filter((id) => id !== c.id)))} />
                    <span className="min-w-0 flex-1 space-y-1">
                      <span className="block text-sm text-[var(--color-text-primary)]">
                        <span className="mr-2 text-xs text-[var(--color-text-muted)]">{contentNo(c.content_no)}</span>{c.title}
                      </span>
                      <ContentTags card={c} />
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-[var(--color-text-muted)]">{speechDuration(c.words)}</span>
                  </label>
                </li>
              ))}
            </ul>
            {stock > 0 && <p className="mt-1.5 text-xs text-[var(--color-text-muted)]">{stock} stok metin listede yok: çekim gerektirmez.</p>}
          </div>
          {error && <p role="alert" className="text-sm text-[var(--color-error)]">{error}</p>}
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-[var(--color-text-secondary)]">
              {picked.length > 0 && `Toplam metin süresi ${speechDuration(picked.reduce((n, c) => n + c.words, 0))}`}
            </p>
            <Button type="submit" disabled={pending || picked.length === 0 || !date}>
              {pending ? 'Planlanıyor…' : picked.length > 0 ? `${picked.length} çekimi planla` : 'Metin seç'}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
