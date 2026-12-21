'use client';

/**
 * Listedeki hazır tweet kutusu.
 *
 * Grok'un uygulamasında atılacak metin gözünün önünde duruyor; panelde
 * haberi açıp aşağı inmek gerekiyordu. Artık listede, kopyalama düğmesiyle:
 * haber akışını kaydırırken doğrudan X'e yapıştırabilirsin.
 */

import * as React from 'react';
import { Check, Copy } from 'lucide-react';

export function TweetBox({ text }: { text: string }) {
  const [kopyalandi, setKopyalandi] = React.useState(false);

  async function kopyala(e: React.MouseEvent) {
    // Satırın kendisi haberi açıyor; kopyalama onu tetiklemesin.
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      setKopyalandi(true);
      window.setTimeout(() => setKopyalandi(false), 2000);
    } catch {
      // İzin yoksa metin zaten ekranda ve seçilebilir.
    }
  }

  return (
    <div className="surface-control mt-2 rounded-[var(--radius-md)] p-2.5">
      <p className="text-[13px] leading-relaxed whitespace-pre-wrap break-words text-[var(--color-text-primary)]">
        {text}
      </p>
      <div className="mt-1.5 flex items-center justify-between gap-2">
        <span className="text-xs text-[var(--color-text-muted)]">
          Grok&apos;un tweet&apos;i · {text.length} karakter
        </span>
        <button
          type="button"
          onClick={kopyala}
          className="inline-flex items-center gap-1 text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
        >
          {kopyalandi ? (
            <>
              <Check className="h-3.5 w-3.5 text-[var(--color-success)]" aria-hidden /> Kopyalandı
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden /> Kopyala
            </>
          )}
        </button>
      </div>
    </div>
  );
}
