'use client';

/** Karnenin görseli: Görsel Stüdyosu şablonuyla önizleme ve indirme. */

import { useCallback, useState } from 'react';
import { Download } from 'lucide-react';
import { SablonOnizleme } from '@/components/gorsel/sablon-onizleme';
import { UyariListesi } from '@/components/gorsel/uyari-listesi';
import { Button } from '@/components/ui/button';
import { useGorselIndir } from '@/hooks/use-gorsel-indir';
import type { KarneVeri } from '@/lib/validations/gorsel';

export function KarneCard({ card }: { card: KarneVeri }) {
  const [warnings, setWarnings] = useState<string[]>([]);
  const { calisan, hata, uyarilar, indir } = useGorselIndir('karne');
  const onCheck = useCallback((list: string[]) => setWarnings(list), []);
  const problems = [...new Set([...warnings, ...uyarilar, ...(hata ? [hata] : [])])];

  return (
    <div className="mt-3 flex flex-wrap items-end gap-3">
      <SablonOnizleme sablon="karne" format="post" veri={card} onDenetim={onCheck} boy="mini" baslik={`${card.baslik} karne görseli`} />
      <div className="min-w-0 flex-1 space-y-2">
        {problems.length > 0 && <UyariListesi baslik="İndirmeden önce" maddeler={problems} ton="uyari" />}
        <Button size="sm" variant="secondary" isLoading={calisan != null} disabled={calisan != null || warnings.length > 0} onClick={() => void indir('post', card)}>
          {calisan == null && <Download className="h-4 w-4" aria-hidden />} Görseli indir
        </Button>
        <p className="text-xs text-[var(--color-text-muted)]">İndirip tweet&apos;e ekle; X penceresi görseli kendisi almaz.</p>
      </div>
    </div>
  );
}
