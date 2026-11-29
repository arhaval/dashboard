'use client';

/**
 * Biten maçlar (arhaval.com, HLTV; tarayıcıda okunur). Skor, haritalar ve iki takımın
 * istatistikleri hazır gelir; ekip paylaşacağı maçı seçer, carousel kendiliğinden dolar.
 */

import { CheckCircle2, Loader2, Wand2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { gunEtiketi } from '@/lib/gorsel/arhaval-mac';
import type { BitenMacOzeti } from '@/lib/gorsel/mac-sonucu';

interface BitenMaclarProps {
  ozetler: BitenMacOzeti[];
  yukleniyor: boolean;
  hata: string | null;
  seciliId: string | null;
  onSec: (id: string) => void;
}

export function BitenMaclar({ ozetler, yukleniyor, hata, seciliId, onSec }: BitenMaclarProps) {
  if (yukleniyor) {
    return (
      <p className="flex items-center gap-2 text-sm text-[var(--color-text-muted)]">
        <Loader2 className="h-4 w-4 animate-spin" />
        Biten maçlar arhaval.com&apos;dan alınıyor…
      </p>
    );
  }
  if (hata) return <p className="text-sm text-[var(--color-error)]">{hata}</p>;
  if (ozetler.length === 0) {
    return (
      <p className="flex items-center gap-2 text-sm text-[var(--color-text-muted)]">
        <CheckCircle2 className="h-4 w-4" />
        Son 2 günde biten Türk takımı maçı yok.
      </p>
    );
  }
  return (
    <ul>
      {ozetler.map((m) => {
        const secili = m.id === seciliId, kilitli = m.engeller.length > 0;
        return (
          <li key={m.id} className="flex flex-col gap-3 border-b border-[var(--color-border)] py-4 last:border-b-0 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-4">
              <div className="w-20 shrink-0 text-sm">
                <p className="text-[var(--color-text-muted)]">{m.bitis ? gunEtiketi(m.bitis) : 'Tarih yok'}</p>
                <p className="font-mono text-[var(--color-text-primary)]">{m.skor}</p>
              </div>
              <div className="min-w-0">
                <p className="truncate font-medium text-[var(--color-text-primary)]">{m.baslik}</p>
                <p className="truncate text-xs text-[var(--color-text-muted)]">{m.turnuvaSatiri || 'Turnuva bilgisi yok'}</p>
                {kilitli && <p className="mt-1 text-xs text-[var(--color-error)]">{m.engeller.join(' · ')}</p>}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {secili && <Badge tone="accent">Seçili</Badge>}
              <Button size="sm" variant={secili ? 'secondary' : 'default'} disabled={kilitli} onClick={() => onSec(m.id)}>
                <Wand2 className="mr-2 h-4 w-4" />
                Carousel&apos;i hazırla
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
