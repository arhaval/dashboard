'use client';

/** "Sıra sende": seslendiren sesi, kurgucu videoyu buradan teslim eder. */

import { useState } from 'react';
import { useActionTransition } from '@/hooks/use-action-transition';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface DeliveryBarProps {
  kind: 'VOICE' | 'EDIT';
  currentUrl: string | null;
  onDeliver: (url: string | null) => Promise<{ error?: string }>;
}

const COPY = {
  VOICE: { title: 'Seslendirme sende', hint: 'Metni oku, kaydı yükle ve bağlantısını bırak.', button: 'Sesi teslim et', label: 'Ses bağlantısı' },
  EDIT: { title: 'Kurgu sende', hint: 'Bitince video bağlantısını bırak; kart Yayına hazır\'a geçer.', button: 'Kurguyu teslim et', label: 'Video bağlantısı' },
} as const;

export function DeliveryBar({ kind, currentUrl, onDeliver }: DeliveryBarProps) {
  const [url, setUrl] = useState(currentUrl ?? '');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useActionTransition();
  const copy = COPY[kind];
  return (
    <form onSubmit={(e) => { e.preventDefault(); start(async () => setError((await onDeliver(url.trim() || null)).error ?? null)); }}
      className="rounded-[var(--radius-md)] border border-[var(--color-text-secondary)] bg-white/[0.06] p-3">
      <p className="text-sm font-semibold text-[var(--color-text-primary)]">{copy.title}</p>
      <p className="mb-2.5 text-xs text-[var(--color-text-secondary)]">{copy.hint}</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" aria-label={copy.label} />
        <Button type="submit" disabled={pending} className="shrink-0">{pending ? 'Gönderiliyor…' : copy.button}</Button>
      </div>
      {error && <p className="mt-2 text-xs text-[var(--color-error)]">{error}</p>}
    </form>
  );
}
