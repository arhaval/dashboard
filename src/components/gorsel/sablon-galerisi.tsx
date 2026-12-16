/**
 * Görsel Stüdyosu → şablon galerisi: her tasarım bir kart. Kart seçilince altında o tasarımın çalışma
 * alanı açılır. YENİ TASARIM = GORSEL_SABLON_KARTLARI'na bir satır + gorsel-studyosu.tsx'te çalışma alanı.
 * Ana Sayfa'nın kart dili: düz yüzey, 1px kenar, seçilince mavi kenar; başlık 14 px, açıklama soluk.
 */

import { CalendarClock, Newspaper, Trophy, type LucideIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export type SablonKarti = 'mac-sonucu' | 'mac-gunu' | 'haber';

export const GORSEL_SABLON_KARTLARI: { key: SablonKarti; ad: string; aciklama: string; cikti: string; ikon: LucideIcon }[] = [
  { key: 'mac-sonucu', ad: 'Maç sonucu', aciklama: 'Biten maçtan carousel: sonuç, istatistik, kapanış', cikti: '3 sayfa · Post HD', ikon: Trophy },
  { key: 'mac-gunu', ad: 'Maç günü', aciklama: 'Yaklaşan maçın duyuru postu', cikti: 'Post · Post HD · Hikâye', ikon: CalendarClock },
  { key: 'haber', ad: 'Haber', aciklama: 'Haber postu: başlık, açıklama, fotoğraf', cikti: 'Post 1080×1440', ikon: Newspaper },
];

interface SablonGalerisiProps {
  secili: SablonKarti | null;
  onSec: (k: SablonKarti) => void;
  /** Kartın sağ üstünde: o şablon için hazır maç sayısı (yoksa gösterilmez). */
  hazir: Partial<Record<SablonKarti, number>>;
}

export function SablonGalerisi({ secili, onSec, hazir }: SablonGalerisiProps) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {GORSEL_SABLON_KARTLARI.map(({ key, ad, aciklama, cikti, ikon: Ikon }) => {
        const aktif = key === secili;
        const sayi = hazir[key];
        return (
          <li key={key}>
            <button
              type="button"
              aria-pressed={aktif}
              onClick={() => onSec(key)}
              className={cn(
                'flex h-full w-full flex-col gap-3 rounded-[var(--radius-lg)] border bg-[var(--color-bg-secondary)] p-4 text-left transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]',
                aktif ? 'border-[var(--color-text-secondary)]' : 'border-[var(--color-border)] hover:border-[var(--color-border-hover)]',
              )}
            >
              <span className="flex items-start justify-between gap-2">
                <span className={cn(
                  'flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)]',
                  aktif ? 'bg-[var(--color-accent-muted)] text-[var(--color-text-primary)]' : 'bg-[var(--color-bg-tertiary)] text-[var(--color-text-secondary)]',
                )}>
                  <Ikon className="h-4 w-4" />
                </span>
                {sayi != null && sayi > 0 && <Badge tone="accent" size="sm">{sayi} maç hazır</Badge>}
              </span>
              <span>
                <span className="block text-sm font-semibold text-[var(--color-text-primary)]">{ad}</span>
                <span className="mt-0.5 block text-xs text-[var(--color-text-muted)]">{aciklama}</span>
              </span>
              <span className="mt-auto text-[11px] text-[var(--color-text-muted)]">{cikti}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
