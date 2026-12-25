'use client';

/** Medya: ses ve video teslim bağlantıları + serbest dosya bağlantıları listesi. */

import { useState } from 'react';
import { useActionTransition } from '@/hooks/use-action-transition';
import { ExternalLink, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AutoField } from './auto-field';
import type { ContentQueueItem, MediaLink } from './content-queue.constants';
import type { ContentFieldsInput } from '@/lib/validations/content';

interface MediaPanelProps {
  card: ContentQueueItem;
  readOnly: boolean;
  save: (patch: ContentFieldsInput) => Promise<{ error?: string }>;
}

const OpenLink = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-w-0 items-center gap-1.5 text-sm text-[var(--color-text-primary)] hover:underline">
    <span className="truncate">{children}</span><ExternalLink className="h-3.5 w-3.5 shrink-0" />
  </a>
);

export function MediaPanel({ card, readOnly, save }: MediaPanelProps) {
  const [draft, setDraft] = useState<MediaLink>({ label: '', url: '' });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useActionTransition();

  function write(media_links: MediaLink[], done?: () => void) {
    start(async () => {
      const res = await save({ media_links });
      setError(res.error ?? null);
      if (!res.error) done?.();
    });
  }

  return (
    <div className="space-y-5">
      {([['voice_url', 'Ses dosyası', 'Sesi aç'], ['video_url', 'Video dosyası', 'Videoyu aç']] as const).map(([key, label, open]) => (
        <div key={key} className="space-y-1.5">
          <AutoField label={label} value={card[key]} readOnly={readOnly} placeholder={readOnly ? 'Henüz eklenmedi' : 'Drive, Dropbox ya da WeTransfer bağlantısı'}
            save={(v) => save({ [key]: v.trim() || null })} />
          {card[key] && <OpenLink href={card[key]}>{open}</OpenLink>}
        </div>
      ))}

      <div>
        <p className="mb-1.5 text-sm font-medium text-[var(--color-text-secondary)]">Diğer bağlantılar</p>
        {card.media_links.length > 0 ? (
          <ul className="divide-y divide-[var(--color-border)] rounded-[var(--radius-md)] border border-[var(--color-border)]">
            {card.media_links.map((m, i) => (
              <li key={`${m.url}-${i}`} className="flex items-center justify-between gap-3 px-3 py-2">
                <OpenLink href={m.url}>{m.label || m.url}</OpenLink>
                {!readOnly && (
                  <Button variant="ghost" size="icon" disabled={pending} title="Bağlantıyı kaldır" aria-label={`${m.label || m.url} bağlantısını kaldır`}
                    onClick={() => write(card.media_links.filter((_, j) => j !== i))}><X className="h-4 w-4" /></Button>
                )}
              </li>
            ))}
          </ul>
        ) : <p className="text-xs text-[var(--color-text-muted)]">Görsel, müzik ya da klip klasörlerini buraya ekle.</p>}
        {!readOnly && (
          <form className="mt-3 flex flex-col gap-2 sm:flex-row"
            onSubmit={(e) => { e.preventDefault(); if (draft.url.trim()) write([...card.media_links, { label: draft.label.trim(), url: draft.url.trim() }], () => setDraft({ label: '', url: '' })); }}>
            <Input value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} maxLength={120} placeholder="Ad (isteğe bağlı)" aria-label="Bağlantı adı" className="sm:w-44" />
            <Input value={draft.url} onChange={(e) => setDraft({ ...draft, url: e.target.value })} type="url" placeholder="https://…" aria-label="Bağlantı adresi" />
            <Button type="submit" variant="outline" disabled={pending || !draft.url.trim()}><Plus className="h-4 w-4" /> Ekle</Button>
          </form>
        )}
        {error && <p className="mt-2 text-xs text-[var(--color-error)]">{error}</p>}
      </div>
    </div>
  );
}
