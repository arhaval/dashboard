'use client';

/** Metnin önceki sürümleri: seç, oku, istersen geri dön. Şu anki metin de saklanır. */

import { useState } from 'react';
import { useActionTransition } from '@/hooks/use-action-transition';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { countWords } from '@/lib/content-board';
import type { Person, TextVersion } from './content-queue.constants';

const when = (iso: string) =>
  new Date(iso).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' });

interface TextVersionsProps {
  versions: TextVersion[];
  people: Person[];
  readOnly: boolean;
  onRestore: (versionId: string) => Promise<string | null>;
}

export function TextVersions({ versions, people, readOnly, onRestore }: TextVersionsProps) {
  const [selectedId, setSelectedId] = useState(versions[0]?.id);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useActionTransition();
  const selected = versions.find((v) => v.id === selectedId);

  return (
    <div className="grid gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-sunken)] p-3 sm:grid-cols-[190px_minmax(0,1fr)]">
      <ul className="max-h-60 space-y-0.5 overflow-y-auto">
        {versions.map((v) => (
          <li key={v.id}>
            <button type="button" aria-pressed={v.id === selectedId} onClick={() => setSelectedId(v.id)}
              className={cn('w-full rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-xs transition-colors',
                v.id === selectedId ? 'bg-[var(--color-bg-tertiary)] text-[var(--color-text-primary)]' : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-tertiary)]')}>
              <span className="block">{when(v.created_at)}</span>
              <span className="text-[11px] text-[var(--color-text-muted)]">
                {people.find((p) => p.id === v.saved_by)?.name ?? 'Bilinmiyor'} · {countWords(v.content_text)} kelime
              </span>
            </button>
          </li>
        ))}
      </ul>
      {selected && (
        <div className="min-w-0 space-y-2">
          <p className="max-h-48 overflow-y-auto whitespace-pre-wrap text-sm leading-6 text-[var(--color-text-secondary)]">{selected.content_text}</p>
          {!readOnly && (
            <div className="flex flex-wrap items-center gap-3">
              <Button size="sm" variant="outline" disabled={pending} onClick={() => start(async () => setError(await onRestore(selected.id)))}>
                {pending ? 'Dönülüyor…' : 'Bu sürüme dön'}
              </Button>
              <span className="text-[11px] text-[var(--color-text-muted)]">Şu anki metin de sürüm olarak saklanır.</span>
            </div>
          )}
          {error && <p className="text-xs text-[var(--color-error)]">{error}</p>}
        </div>
      )}
    </div>
  );
}
