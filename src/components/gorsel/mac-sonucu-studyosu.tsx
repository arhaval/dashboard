'use client';

/**
 * Maç sonucu + istatistik carousel'ı, üç adım:
 *   1. Maçı seç          → skor, haritalar, tablolar ve iki logo arhaval.com'dan kendiliğinden gelir
 *   2. Kapak fotoğrafı   → yükle, odağı önizlemeye tıklayarak seç
 *   3. Kontrol et, indir → sayfalar yan yana, tek kontrol kutusu, tek düğme; gerekirse "Düzelt"
 * Akış hooks/use-mac-sonucu'da; hiza sunucuda ölçülerek yapılır (lib/gorsel/hiza).
 */

import { useRef } from 'react';
import type { BitenMac, BitenMacOzeti } from '@/lib/gorsel/mac-sonucu';
import { MAC_SONUCU_SAYFALARI, useMacSonucu } from '@/hooks/use-mac-sonucu';
import type { LogoYeri } from '@/hooks/use-takim-logolari';
import { sorunluLogolar, type LogoSorunu } from '@/lib/gorsel/uyari';
import { Adim, type AdimDurumu } from './adim';
import { BitenMacKartlari } from './biten-mac-kartlari';
import { FotoAlani } from './foto-alani';
import { MacSonucuDuzelt } from './mac-sonucu-duzelt';
import { MacSonucuIndir } from './mac-sonucu-indir';

interface MacSonucuStudyosuProps {
  maclar: BitenMac[];
  ozetler: BitenMacOzeti[];
  yukleniyor: boolean;
  hata: string | null;
}

export function MacSonucuStudyosu({ maclar, ozetler, yukleniyor, hata }: MacSonucuStudyosuProps) {
  const s = useMacSonucu(maclar);
  const fotoAdimi = useRef<HTMLDivElement>(null);
  const sec = (id: string) => {
    void s.sec(id);
    fotoAdimi.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const ozet = ozetler.find((o) => o.id === s.seciliId) ?? null;
  const sayfa = MAC_SONUCU_SAYFALARI.length;
  // Eksik, HD için küçük ya da zeminde görünmeyen logolar: "Düzelt" açılır, yükleme alanı sebebiyle en üste çıkar.
  const yerler = ['takim', 'rakip'] as const;
  const sorunlu = s.metinler ? sorunluLogolar(s.denetim, s.metinler.adlar) : {};
  const vurgula: Partial<Record<LogoYeri, LogoSorunu | 'yok'>> = {};
  yerler.forEach((y, i) => {
    if (s.metinler && !s.logoYukleniyor && !s.logolar[y]) vurgula[y] = 'yok';
    else if (sorunlu[i as 0 | 1]) vurgula[y] = sorunlu[i as 0 | 1];
  });

  const adim1: AdimDurumu = ozet && !s.logoYukleniyor ? 'tamam' : 'aktif';
  const adim2: AdimDurumu = !ozet ? 'bekliyor' : s.foto ? 'tamam' : 'aktif';
  const adim3: AdimDurumu = ozet && s.foto ? 'aktif' : 'bekliyor';
  const bosMetin = !ozet ? 'Önce maçı seç'
    : s.logoYukleniyor ? 'Logolar indiriliyor…'
      : s.logoEksik.length ? 'Logo eksik; "Düzelt"ten yükle'
        : !s.foto ? 'Kapak fotoğrafını yükle' : 'Hazırlanıyor…';

  return (
    <div className="flex flex-col gap-4">
      <Adim no={1} baslik="Maçı seç" durum={adim1} ozet={ozet ? `${ozet.baslik} · ${ozet.skor}` : 'Son 48 saatte biten maçlardan paylaşacağını seç'}>
        <BitenMacKartlari
          ozetler={ozetler}
          yukleniyor={yukleniyor}
          hata={hata}
          seciliId={s.seciliId}
          logoYukleniyor={s.logoYukleniyor}
          onSec={sec}
        />
      </Adim>

      <div ref={fotoAdimi} className="scroll-mt-6">
        <Adim no={2} baslik="Kapak fotoğrafı" durum={adim2} ozet={s.foto ? s.foto.ad : 'Maçtan bir fotoğraf yükle; odağını önizlemeye tıklayarak seç'}>
          {adim2 !== 'bekliyor' && (
            <FotoAlani foto={s.foto} hata={s.fotoHatasi} odak={s.odak} onFoto={s.fotoSec} onOdak={s.setOdak} />
          )}
        </Adim>
      </div>

      <Adim
        no={3}
        baslik="Kontrol et ve indir"
        durum={adim3}
        ozet={adim3 === 'aktif' ? `${sayfa} sayfaya bak, sorun yoksa indir` : `Maç ve fotoğraf hazır olunca ${sayfa} sayfa burada görünür`}
      >
        {ozet && s.metinler && (
          <MacSonucuIndir
            veriler={s.hazir}
            kapanis={s.kapanis}
            bosMetin={bosMetin}
            onDenetim={s.onDenetim}
            notlar={s.notlar}
            eksikler={[
              ...s.logoEksik.map((ad) => `${ad} logosu arhaval.com'da yok ya da inmedi; aşağıdaki "Düzelt"ten yükle.`),
              ...(s.foto ? [] : ['Kapak fotoğrafı yüklenmedi.']),
            ]}
            sorunlar={[...s.donusumHatalari, ...s.denetim, ...s.sunucuUyarilari, ...(s.sunucuHatasi ? [s.sunucuHatasi] : [])]}
            sunucuHatasi={Boolean(s.sunucuHatasi) || s.sunucuUyarilari.length > 0}
            ilerleme={s.ilerleme}
            onIndir={s.hepsiniIndir}
            duzeltAcik={Object.keys(vurgula).length > 0}
            duzelt={(
              <MacSonucuDuzelt
                metinler={s.metinler}
                duzeltme={s.duzeltme}
                onDuzeltme={s.setDuzeltme}
                logolar={s.logolar}
                koken={s.logo.koken}
                onLogo={s.logo.yukle}
                onKaydiSil={s.logo.kaydiSil}
                kayitHatasi={s.logo.kayitHatasi}
                vurgula={vurgula}
              />
            )}
          />
        )}
      </Adim>
    </div>
  );
}
