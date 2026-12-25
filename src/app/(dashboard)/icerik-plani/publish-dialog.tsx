'use client';

/**
 * Yayınla / yayın bilgilerini düzelt. Her platformun kendi bağlantısı ve yayın
 * tarihi var. YouTube ve Instagram sayıları kendiliğinden gelir; diğerlerinin
 * sayısı yalnızca düzeltmede, elle girilir.
 */

import { useState } from 'react';
import { useActionTransition } from '@/hooks/use-action-transition';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { billingPlan } from '@/lib/content-board';
import { initialRows, rowsToPublications, type PublishRow } from './publish-form';
import { MANUAL_METRIC_FIELDS, PUBLISH_PLATFORMS, type BoardCard, type ContentPlatform, type ContentQueueItem, type PublicationInput } from './content-queue.constants';
import { publishContent, updatePublications } from './queue-actions';

interface PublishDialogProps {
  card: BoardCard | ContentQueueItem;
  /** Yayınlanmış kartın mevcut kayıtları (düzeltme). */
  existing?: PublicationInput[];
  nameOf: (id: string | null) => string | null;
  onClose: () => void;
  onDone: () => void;
}

const metricsFor = (platform: ContentPlatform) => MANUAL_METRIC_FIELDS.filter((f) => f.key !== 'impressions' || platform === 'X');

export function PublishDialog({ card, existing, nameOf, onClose, onDone }: PublishDialogProps) {
  const editing = card.stage === 'YAYINLANDI';
  const saved = existing ?? [];
  const [rows, setRows] = useState<PublishRow[]>(() => initialRows({ existing: saved, contentType: card.content_type, now: new Date() }));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useActionTransition();
  const patch = (platform: ContentPlatform, next: Partial<PublishRow>) =>
    setRows((prev) => prev.map((r) => (r.platform === platform ? { ...r, ...next } : r)));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const built = rowsToPublications(rows, saved);
    if (built.error !== undefined) { setError(built.error); return; }
    start(async () => {
      const res = editing ? await updatePublications(card.id, built.publications) : await publishContent(card.id, built.publications);
      if (res.error) setError(res.error);
      else onDone();
    });
  }

  const jobs = billingPlan(card).map((j) => `${nameOf(j.user_id) ?? 'Seçilen kişi'} (${j.work_type === 'VOICE' ? 'seslendirme' : 'kurgu'})`);
  const missing = [
    card.voice_status === 'TAMAMLANDI' && !card.voiced_by ? 'seslendiren' : null,
    !card.edited_by ? 'kurgulayan' : null,
  ].filter(Boolean);

  return (
    <Dialog open onClose={onClose} title={editing ? 'Yayın bilgileri' : 'Yayınla'} description={card.title}>
      <form onSubmit={submit} className="space-y-4">
        <ul className="divide-y divide-[var(--color-border)] rounded-[var(--radius-md)] border border-[var(--color-border)]">
          {rows.map((row) => {
            const meta = PUBLISH_PLATFORMS.find((p) => p.value === row.platform);
            return (
              <li key={row.platform} className="space-y-2 p-3">
                <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[var(--color-text-primary)]">
                  <input type="checkbox" checked={row.checked} onChange={(e) => patch(row.platform, { checked: e.target.checked })} />
                  {meta?.label}
                </label>
                {row.checked && (
                  <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_190px]">
                    <Input type="url" value={row.url} onChange={(e) => patch(row.platform, { url: e.target.value })} placeholder="Yayın bağlantısı" aria-label={`${meta?.label} bağlantısı`} className="h-9 text-[13px]" />
                    <Input type="datetime-local" value={row.publishedAt} onChange={(e) => patch(row.platform, { publishedAt: e.target.value })} aria-label={`${meta?.label} yayın tarihi`} className="h-9 text-[13px]" />
                    {editing && !meta?.auto && (
                      <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                        {metricsFor(row.platform).map((f) => (
                          <Input key={f.key} type="number" min={0} value={row.metrics[f.key]} title={f.hint ?? f.label} placeholder={f.label} aria-label={`${meta?.label} ${f.label}`}
                            onChange={(e) => patch(row.platform, { metrics: { ...row.metrics, [f.key]: e.target.value } })} className="h-9 text-[13px]" />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {!editing && (
          <div className="space-y-1 text-xs text-[var(--color-text-secondary)]">
            <p>{jobs.length ? `Ücret taslağı açılacak: ${jobs.join(', ')}.` : 'Ücret taslağı açılmayacak.'}</p>
            {missing.length > 0 && <p className="text-[var(--color-warning)]">Kartta {missing.join(' ve ')} seçilmemiş; bu iş için taslak açılmaz.</p>}
            <p className="text-[var(--color-text-muted)]">Yayınlanan kart panoda geri alınamaz, bilgileri düzeltilebilir.</p>
          </div>
        )}
        {error && <p role="alert" className="text-sm text-[var(--color-error)]">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>Vazgeç</Button>
          <Button type="submit" disabled={pending}>{pending ? 'Kaydediliyor…' : editing ? 'Kaydet' : 'Yayınla'}</Button>
        </div>
      </form>
    </Dialog>
  );
}
