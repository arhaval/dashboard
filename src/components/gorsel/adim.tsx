/**
 * Görsel Stüdyosu adımı: numara + başlık + tek satır durum, altında içerik.
 * İki sekme de (maç sonucu, maç günü) aynı 1-2-3 düzenini bu bileşenle kurar.
 *
 *  tamam    → numara yerine onay işareti; özet satırı seçilen şeyi söyler
 *  aktif    → sıradaki adım
 *  bekliyor → önceki adım bitmeden soluk; içerik yerine ne beklendiği yazar
 */

import { Check } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export type AdimDurumu = 'tamam' | 'aktif' | 'bekliyor';

interface AdimProps {
  no: number;
  baslik: string;
  durum: AdimDurumu;
  /** Başlığın yanında tek satır: seçilen maç, yüklenen dosya ya da ne beklendiği. */
  ozet?: string;
  /** Başlık satırının sağı (ör. önizleme formatı). */
  sag?: React.ReactNode;
  children?: React.ReactNode;
}

export function Adim({ no, baslik, durum, ozet, sag, children }: AdimProps) {
  const bekliyor = durum === 'bekliyor';
  return (
    // relative: içerideki sr-only öğeler (gizli başlık eki, dosya girişleri) sayfaya göre değil karta göre
    // konumlansın; yoksa panelin kaydırma alanından taşıp sayfayı aşağı uzatıyordu (altta siyah boşluk).
    <Card aria-disabled={bekliyor || undefined} className={cn('relative', bekliyor && 'opacity-60')}>
      <div className="flex items-center gap-3 p-5">
        <span
          aria-hidden
          className={cn(
            'flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] font-mono text-sm',
            durum === 'tamam' && 'bg-[var(--color-success-muted)] text-[var(--color-success)]',
            durum === 'aktif' && 'bg-[var(--color-text-primary)] text-[var(--color-bg-primary)]',
            bekliyor && 'border border-[var(--color-border)] text-[var(--color-text-muted)]',
          )}
        >
          {durum === 'tamam' ? <Check className="h-4 w-4" /> : no}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold leading-tight text-[var(--color-text-primary)]">
            <span className="sr-only">Adım {no}: </span>{baslik}
          </h2>
          {ozet && <p className="mt-1 truncate text-xs text-[var(--color-text-muted)]">{ozet}</p>}
        </div>
        {sag}
      </div>
      {children && <CardContent>{children}</CardContent>}
    </Card>
  );
}
