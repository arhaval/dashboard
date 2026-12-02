'use client';

/**
 * Maç sonucu → biten maçlar paneli: son 48 saatte biten Türk takımı maçları, satır satır.
 * Her satırda iki logo, "takım skor rakip", turnuva ve "x saat önce". Kilitli maçın sebebi tek cümle.
 */

import type { BitenMacOzeti } from '@/lib/gorsel/mac-sonucu';
import { Panel, PanelHeader } from '@/components/ui/panel';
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

function Icerik({ ozetler, yukleniyor, hata, seciliId, logoYukleniyor, onSec }: BitenMacKartlariProps) {
  if (yukleniyor) return <div className="p-4"><DurumSatiri tur="yukleniyor">Biten maçlar arhaval.com&apos;dan alınıyor…</DurumSatiri></div>;
  if (hata) return <div className="p-4"><DurumSatiri tur="hata">Biten maçlar alınamadı. Sayfayı yenile; düzelmezse arhaval.com&apos;u kontrol et.</DurumSatiri></div>;
  if (ozetler.length === 0) {
    return <p className="px-4 py-6 text-sm text-[var(--color-text-muted)]">Son {GORSEL_BITEN_MAC_SAAT} saatte biten Türk takımı maçı yok. Maç bitince burada kendiliğinden belirir.</p>;
  }
  return (
    <ul className="divide-y divide-[var(--color-border)]">
      {ozetler.map((m) => (
        <MacKarti
          key={m.id}
          logolar={<><TakimLogosu kaynak={m.takimLogo} ad={m.takimAd} /><TakimLogosu kaynak={m.rakipLogo} ad={m.rakipAd} /></>}
          baslik={(
            <>
              {m.takimAd}
              <span className={cn('mx-2 font-mono font-semibold', m.kazandik === false ? 'text-[var(--color-text-secondary)]' : 'text-[var(--color-text-primary)]')}>{m.skor}</span>
              {m.rakipAd}
            </>
          )}
          ust={m.turnuvaSatiri}
          zaman={m.bitis ? gecenSure(m.bitis) : 'Tarih yok'}
          secili={m.id === seciliId}
          kilit={m.kilit}
          yukleniyor={m.id === seciliId && logoYukleniyor}
          onSec={() => onSec(m.id)}
        />
      ))}
    </ul>
  );
}

export function BitenMacKartlari(p: BitenMacKartlariProps) {
  return (
    <Panel>
      <PanelHeader title="Biten maçlar" count={p.yukleniyor ? undefined : p.ozetler.length} hint={`Son ${GORSEL_BITEN_MAC_SAAT} saat · paylaşacağın maçı seç`} />
      <Icerik {...p} />
    </Panel>
  );
}
