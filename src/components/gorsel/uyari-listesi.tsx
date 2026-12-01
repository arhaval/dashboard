'use client';

/**
 * Uyarı kutusu: her madde ekibin anlayacağı tek cümle (lib/gorsel/uyari.ts); şablonun ya da
 * sunucunun ham metni kutunun altında, varsayılan olarak KAPALI "Ayrıntı" içinde durur.
 * Uzun bir hata metni düzeni itmez: ayrıntı kayar, kelimeler kırılır.
 */

import { AlertTriangle, Info, XCircle } from 'lucide-react';
import { uyariCumleleri } from '@/lib/gorsel/uyari';
import { cn } from '@/lib/utils';

export type UyariTonu = 'bilgi' | 'uyari' | 'hata';

const TON: Record<UyariTonu, { renk: string; Ikon: typeof Info }> = {
  bilgi: { renk: 'text-[var(--color-info)]', Ikon: Info },
  uyari: { renk: 'text-[var(--color-warning)]', Ikon: AlertTriangle },
  hata: { renk: 'text-[var(--color-error)]', Ikon: XCircle },
};

interface UyariListesiProps {
  baslik: string;
  /** Ham uyarılar. */
  maddeler: string[];
  ton: UyariTonu;
  /** false: maddeler zaten sade Türkçe (ör. form eksikleri), çevrilmeden gösterilir. */
  cevir?: boolean;
  /** Zaten sade Türkçe yazılmış ek cümleler; maddelerin önünde, çevrilmeden gösterilir. */
  cumleler?: string[];
}

export function UyariListesi({ baslik, maddeler, ton, cevir = true, cumleler = [] }: UyariListesiProps) {
  if (maddeler.length === 0 && cumleler.length === 0) return null;
  const satirlar = [
    ...cumleler.map((c) => ({ cumle: c, ayrinti: '' })),
    ...(cevir ? uyariCumleleri(maddeler) : maddeler.map((m) => ({ cumle: m, ayrinti: '' }))),
  ];
  const ayrinti = satirlar.map((s) => s.ayrinti).filter(Boolean).join('\n');
  const { renk, Ikon } = TON[ton];
  return (
    <div role={ton === 'bilgi' ? 'status' : 'alert'} className="min-w-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-sunken)] p-4">
      <p className={cn('mb-2 flex items-center gap-2 text-sm font-medium', renk)}>
        <Ikon className="h-4 w-4 shrink-0" />
        {baslik}
      </p>
      <ul className="space-y-1 text-sm text-[var(--color-text-secondary)] [overflow-wrap:anywhere]">
        {satirlar.map((s) => <li key={s.cumle}>{s.cumle}</li>)}
      </ul>
      {ayrinti && (
        <details className="mt-3 text-xs text-[var(--color-text-muted)]">
          <summary className="cursor-pointer select-none hover:text-[var(--color-text-secondary)]">Ayrıntı</summary>
          <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap font-mono [overflow-wrap:anywhere]">{ayrinti}</pre>
        </details>
      )}
    </div>
  );
}
