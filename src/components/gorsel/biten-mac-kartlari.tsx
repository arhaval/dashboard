'use client';

/**
 * Maç sonucu → adım 1: son 48 saatte biten Türk takımı maçları, kart kart.
 * Her kartta iki logo, seri skoru, turnuva ve "x saat önce". Kilitli maçın sebebi tek cümle.
 */

import type { BitenMacOzeti } from '@/lib/gorsel/mac-sonucu';
import { GORSEL_BITEN_MAC_SAAT } from '@/constants/gorsel';
import { gecenSure } from '@/lib/gorsel/uyari';
import { cn } from '@/lib/utils';
import { DurumSatiri } from './durum-satiri';
import { MacKarti } from './mac-karti';
import { TakimLogosu } from './takim-logosu';

interface BitenMacKartlariProps {
  ozetler: BitenMacOzeti[];
  yukleniyor: boolean;
  hata: string | null;
  seciliId: string | null;
  logoYukleniyor: boolean;
  onSec: (id: string) => void;
}

function Takim({ ad, kaynak }: { ad: string; kaynak: BitenMacOzeti['takimLogo'] }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center">
      <TakimLogosu kaynak={kaynak} ad={ad} />
      <span className="w-full truncate text-xs font-medium text-[var(--color-text-primary)]">{ad}</span>
    </span>
  );
}

export function BitenMacKartlari({ ozetler, yukleniyor, hata, seciliId, logoYukleniyor, onSec }: BitenMacKartlariProps) {
  if (yukleniyor) return <DurumSatiri tur="yukleniyor">Biten maçlar arhaval.com&apos;dan alınıyor…</DurumSatiri>;
  if (hata) return <DurumSatiri tur="hata">Biten maçlar alınamadı. Sayfayı yenile; düzelmezse arhaval.com&apos;u kontrol et.</DurumSatiri>;
  if (ozetler.length === 0) {
    return <DurumSatiri tur="bos">Son {GORSEL_BITEN_MAC_SAAT} saatte biten Türk takımı maçı yok. Maç bitince burada kendiliğinden belirir.</DurumSatiri>;
  }
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {ozetler.map((m) => (
        <MacKarti
          key={m.id}
          ust={m.turnuvaSatiri}
          zaman={m.bitis ? gecenSure(m.bitis) : 'Tarih yok'}
          secili={m.id === seciliId}
          kilit={m.kilit}
          yukleniyor={m.id === seciliId && logoYukleniyor}
          onSec={() => onSec(m.id)}
        >
          <span className="flex items-center gap-3">
            <Takim ad={m.takimAd} kaynak={m.takimLogo} />
            <span
              className={cn(
                'shrink-0 font-mono text-2xl font-semibold',
                m.kazandik === false ? 'text-[var(--color-text-secondary)]' : 'text-[var(--color-text-primary)]',
              )}
            >
              {m.skor}
            </span>
            <Takim ad={m.rakipAd} kaynak={m.rakipLogo} />
          </span>
        </MacKarti>
      ))}
    </ul>
  );
}
