'use client';

/**
 * Görsel Stüdyosu: üstte şablon galerisi (her tasarım bir kart), altında seçilen tasarımın çalışma alanı.
 * Varsayılan: son 48 saatte biten maç varsa "Maç sonucu", yoksa "Maç günü". Kişi bir kart seçtiyse liste
 * yenilense de seçim değişmez; açılmış çalışma alanları açık kalır (form ve yüklenen fotoğraf kaybolmaz).
 * Yeni tasarım: sablon-galerisi.tsx'e kart + aşağıya çalışma alanı. Şablon kuralları: gorsel/BENIOKU.md.
 */

import { useState } from 'react';
import { BoardSection } from '@/components/ui/panel';
import { useBitenMaclar } from '@/hooks/use-biten-maclar';
import { DurumSatiri } from './durum-satiri';
import { HaberStudyosu } from './haber-studyosu';
import { MacGunuStudyosu } from './mac-gunu-studyosu';
import { MacSonucuStudyosu } from './mac-sonucu-studyosu';
import { GORSEL_SABLON_KARTLARI, SablonGalerisi, type SablonKarti } from './sablon-galerisi';

export function GorselStudyosu() {
  const biten = useBitenMaclar();
  const [secilen, setSecilen] = useState<SablonKarti | null>(null);
  // Bir kez açılan çalışma alanı gizlense de bağlı kalır; içindeki form ve fotoğraf kaybolmaz.
  const [acilan, setAcilan] = useState<Set<SablonKarti>>(new Set());
  const acilabilir = biten.ozetler.filter((o) => !o.kilit).length;
  const varsayilan: SablonKarti | null = biten.yukleniyor ? null : biten.ozetler.length > 0 ? 'mac-sonucu' : 'mac-gunu';
  const sablon = secilen ?? varsayilan;
  const kart = GORSEL_SABLON_KARTLARI.find((k) => k.key === sablon);
  const acik = (k: SablonKarti) => k === sablon || acilan.has(k);
  const sec = (k: SablonKarti) => {
    setSecilen(k);
    setAcilan((a) => new Set(a).add(k));
  };

  return (
    <div className="space-y-6">
      <BoardSection title="Şablonlar" hint="Hazırlayacağın görseli seç">
        <SablonGalerisi secili={sablon} onSec={sec} hazir={{ 'mac-sonucu': biten.yukleniyor ? undefined : acilabilir }} />
      </BoardSection>

      {sablon === null && <DurumSatiri tur="yukleniyor">Maçlar arhaval.com&apos;dan alınıyor…</DurumSatiri>}
      {kart && (
        <BoardSection title={kart.ad} hint={kart.aciklama}>
          {acik('mac-sonucu') && (
            <div hidden={sablon !== 'mac-sonucu'}>
              <MacSonucuStudyosu maclar={biten.maclar} ozetler={biten.ozetler} yukleniyor={biten.yukleniyor} hata={biten.hata} />
            </div>
          )}
          {acik('mac-gunu') && (
            <div hidden={sablon !== 'mac-gunu'}>
              <MacGunuStudyosu />
            </div>
          )}
          {acik('haber') && (
            <div hidden={sablon !== 'haber'}>
              <HaberStudyosu />
            </div>
          )}
        </BoardSection>
      )}
    </div>
  );
}
