'use client';

/**
 * "Tweet yazdır" — haberden Arhaval diliyle tweet seçenekleri.
 *
 * Grok'un hazır tweet'i iki şekilde bozuktu: 45 haberin 28'inde hiç yoktu,
 * gelenler de aynı şablondaydı (olgu paragrafı + "Sizce …?"). Burada üslup
 * kuraldan değil hesabın en çok tutan gerçek tweetlerinden geliyor.
 */

import * as React from 'react';
import { Check, Copy, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { writeTweet } from './actions';

export function TweetWriter({ ideaId }: { ideaId: string }) {
  const [pending, start] = React.useTransition();
  const [variants, setVariants] = React.useState<string[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [kopyalanan, setKopyalanan] = React.useState<number | null>(null);

  async function kopyala(metin: string, i: number) {
    try {
      await navigator.clipboard.writeText(metin);
      setKopyalanan(i);
      window.setTimeout(() => setKopyalanan(null), 2000);
    } catch {
      // İzin yoksa metin zaten ekranda ve seçilebilir.
    }
  }

  return (
    <section className="mt-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-[var(--color-text-muted)]">Tweet</p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={pending}
          onClick={() => {
            setError(null);
            start(async () => {
              const r = await writeTweet(ideaId);
              if (r.error) setError(r.error);
              else setVariants(r.variants ?? []);
            });
          }}
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          {pending ? 'Yazılıyor…' : variants ? 'Yeniden yaz' : 'Tweet yazdır'}
        </Button>
      </div>

      {error && <p className="mt-1 text-xs text-[var(--color-error)]">{error}</p>}

      {variants && variants.length > 0 && (
        <ul className="mt-2 flex flex-col gap-2">
          {variants.map((v, i) => (
            <li key={i} className="surface-control rounded-[var(--radius-md)] p-3">
              <p className="text-[14px] leading-relaxed whitespace-pre-wrap break-words text-[var(--color-text-primary)]">
                {v}
              </p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="text-xs text-[var(--color-text-muted)]">{v.length} karakter</span>
                <Button type="button" variant="ghost" size="sm" onClick={() => kopyala(v, i)}>
                  {kopyalanan === i ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden /> Kopyalandı
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden /> Kopyala
                    </>
                  )}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
