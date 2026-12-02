'use client';

/**
 * Görsel Stüdyosu: iki iş, iki sekme.
 *   Maç sonucu → biten maçtan iki sayfalık carousel (skor + istatistik)
 *   Maç günü   → yaklaşan maçtan maç günü postu
 * Varsayılan sekme: son 48 saatte biten maç varsa "Maç sonucu", yoksa "Maç günü".
 * Kişi bir sekme seçtiyse liste yenilense de sekme değişmez; iki panel de açık kalır (form ve
 * yüklenen fotoğraf sekme değişince kaybolmaz). Yeni şablon: gorsel/BENIOKU.md.
 */

import { useState } from 'react';
import { CalendarClock, Trophy } from 'lucide-react';
import { PanelTabs, TabPanel } from '@/components/ui/panel-tabs';
import { useBitenMaclar } from '@/hooks/use-biten-maclar';
import { DurumSatiri } from './durum-satiri';
import { MacGunuStudyosu } from './mac-gunu-studyosu';
import { MacSonucuStudyosu } from './mac-sonucu-studyosu';

type Sekme = 'sonuc' | 'gun';
const ONEK = 'gorsel-studyosu';

export function GorselStudyosu() {
  const biten = useBitenMaclar();
  const [secilen, setSecilen] = useState<Sekme | null>(null);
  const acilabilir = biten.ozetler.filter((o) => !o.kilit).length;
  const varsayilan: Sekme | null = biten.yukleniyor ? null : biten.ozetler.length > 0 ? 'sonuc' : 'gun';
  const sekme = secilen ?? varsayilan;

  return (
    <div className="flex flex-col gap-4">
      <PanelTabs
        idPrefix={ONEK}
        label="Görsel türü"
        value={sekme ?? ''}
        onChange={(k) => setSecilen(k === 'gun' ? 'gun' : 'sonuc')}
        items={[
          { key: 'sonuc', label: 'Maç sonucu', icon: Trophy, count: biten.yukleniyor ? undefined : acilabilir },
          { key: 'gun', label: 'Maç günü', icon: CalendarClock },
        ]}
      />
      {sekme === null && <DurumSatiri tur="yukleniyor">Maçlar arhaval.com&apos;dan alınıyor…</DurumSatiri>}
      {sekme !== null && (
        <>
          <TabPanel idPrefix={ONEK} tabKey="sonuc" hidden={sekme !== 'sonuc'}>
            <MacSonucuStudyosu maclar={biten.maclar} ozetler={biten.ozetler} yukleniyor={biten.yukleniyor} hata={biten.hata} />
          </TabPanel>
          <TabPanel idPrefix={ONEK} tabKey="gun" hidden={sekme !== 'gun'}>
            <MacGunuStudyosu />
          </TabPanel>
        </>
      )}
    </div>
  );
}
