'use client';

import { useState } from 'react';
import { useActionTransition } from '@/hooks/use-action-transition';
import { Instagram, CheckCircle2, RefreshCw, Link2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { backfillInstagram } from './instagram-actions';

interface Props {
  connected: boolean;
  username?: string | null;
}

export function InstagramConnect({ connected, username }: Props) {
  const [msg, setMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useActionTransition();

  function handleBackfill() {
    setMsg(null);
    startTransition(async () => {
      const res = await backfillInstagram();
      setMsg(res.error ? `Hata: ${res.error}` : `${res.filled} ay dolduruldu`);
    });
  }

  return (
    <div
      className="surface-card mb-6 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-lg)]"
          >
            <Instagram className="h-5 w-5 text-[var(--color-text-secondary)]" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[var(--color-text-primary)]">
              Instagram Bağlantısı
            </p>
            <p className="text-xs text-[var(--color-text-muted)]">
              {connected
                ? `Bağlı${username ? ` — @${username}` : ''} — takipçi, izlenme, beğeni, yorum, kaydetme her ay otomatik.`
                : 'Hesabını bağla; takipçi + aylık etkileşim otomatik gelsin.'}
            </p>
          </div>
        </div>

        {connected ? (
          <div className="flex items-center gap-3">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium bg-[var(--color-success-muted)] text-[var(--color-success)]"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Bağlı
            </span>
            <Button onClick={handleBackfill} size="sm" variant="secondary" disabled={isPending}>
              <RefreshCw className={`h-3.5 w-3.5 ${isPending ? 'animate-spin' : ''}`} />
              {isPending ? 'Dolduruluyor…' : 'Geçmişi Doldur (son 12 ay)'}
            </Button>
          </div>
        ) : (
          <a href="/api/instagram/oauth/start">
            <Button size="sm">
              <Link2 className="h-3.5 w-3.5" /> Hesabı Bağla
            </Button>
          </a>
        )}
      </div>

      {msg && <p className="mt-3 text-xs text-[var(--color-text-secondary)]">{msg}</p>}
    </div>
  );
}
