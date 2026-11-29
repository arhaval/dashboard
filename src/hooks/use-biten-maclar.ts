'use client';

/**
 * Görsel Stüdyosu: arhaval.com'dan son saatlerde biten Türk takımı maçları
 * (tarayıcıdan okunur, bkz. services/gorsel-mac.service.ts).
 */

import { useEffect, useMemo, useState } from 'react';
import { bitenMacOzeti, type BitenMac, type BitenMacOzeti } from '@/lib/gorsel/mac-sonucu';
import { gorselMacService } from '@/services/gorsel-mac.service';

const YENILEME_MS = 60_000;

type Durum = { tur: 'yukleniyor' } | { tur: 'hazir'; maclar: BitenMac[] } | { tur: 'hata'; hata: string };

export function useBitenMaclar() {
  const [durum, setDurum] = useState<Durum>({ tur: 'yukleniyor' });

  // Sayfa açıkken liste her dakika yenilenir: maç bitince sayfayı yenilemeden düşer.
  useEffect(() => {
    let iptal = false;
    const oku = () => gorselMacService
      .bitenler()
      .then((maclar) => { if (!iptal) setDurum({ tur: 'hazir', maclar }); })
      .catch((e: unknown) => {
        if (iptal) return;
        // Yenilemede hata olursa elde olan liste korunur.
        setDurum((d) => (d.tur === 'hazir' ? d : { tur: 'hata', hata: e instanceof Error && e.name !== 'ZodError' ? e.message : 'arhaval.com biten maç listesi okunamadı' }));
      });
    void oku();
    const zamanlayici = setInterval(() => { if (document.visibilityState === 'visible') void oku(); }, YENILEME_MS);
    return () => { iptal = true; clearInterval(zamanlayici); };
  }, []);

  const maclar = useMemo(() => (durum.tur === 'hazir' ? durum.maclar : []), [durum]);
  const ozetler: BitenMacOzeti[] = useMemo(() => maclar.map(bitenMacOzeti), [maclar]);
  return {
    yukleniyor: durum.tur === 'yukleniyor',
    hata: durum.tur === 'hata' ? durum.hata : null,
    maclar,
    ozetler,
  };
}
