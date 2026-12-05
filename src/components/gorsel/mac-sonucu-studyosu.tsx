'use client';

/**
 * Maç sonucu + istatistik carousel'ı, Ana Sayfa'nın iki sütunlu panel düzeni:
 *   sol: Biten maçlar (satır satır; seçince skor, haritalar, tablolar ve iki logo arhaval.com'dan gelir)
 *        + Kapak fotoğrafı
 *   sağ: Carousel paneli: başlıkta seçili maç ve "indir" düğmesi; içinde üç sayfa, kontrol, Düzelt
 * Akış hooks/use-mac-sonucu'da; hiza sunucuda ölçülerek yapılır (lib/gorsel/hiza).
 */

import { useRef } from 'react';
import { Panel, PanelBody, PanelEmpty, PanelHeader } from '@/components/ui/panel';
import type { BitenMac, BitenMacOzeti } from '@/lib/gorsel/mac-sonucu';
import { MAC_SONUCU_SAYFALARI, useMacSonucu } from '@/hooks/use-mac-sonucu';
import type { LogoYeri } from '@/hooks/use-takim-logolari';
import { sorunluLogolar, type LogoSorunu } from '@/lib/gorsel/uyari';
import { BitenMacKartlari } from './biten-mac-kartlari';
import { FotoAlani } from './foto-alani';
import { MacSonucuDuzelt } from './mac-sonucu-duzelt';
import { KaydetPenceresi } from './kaydet-kutusu';
import { MacSonucuIndir, MacSonucuIndirDugmesi, SAYFA_ADI } from './mac-sonucu-indir';

interface MacSonucuStudyosuProps {
  maclar: BitenMac[];
  ozetler: BitenMacOzeti[];
  yukleniyor: boolean;
  hata: string | null;
}

export function MacSonucuStudyosu({ maclar, ozetler, yukleniyor, hata }: MacSonucuStudyosuProps) {
  const s = useMacSonucu(maclar);
  const postPaneli = useRef<HTMLDivElement>(null);
  const sec = (id: string) => {
    void s.sec(id);
    postPaneli.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const ozet = ozetler.find((o) => o.id === s.seciliId) ?? null;
  // Eksik, HD için küçük ya da zeminde görünmeyen logolar: "Düzelt" açılır, yükleme alanı sebebiyle en üste çıkar.
  const yerler = ['takim', 'rakip'] as const;
  const sorunlu = s.metinler ? sorunluLogolar(s.denetim, s.metinler.adlar) : {};
  const vurgula: Partial<Record<LogoYeri, LogoSorunu | 'yok'>> = {};
  yerler.forEach((y, i) => {
    if (s.metinler && !s.logoYukleniyor && !s.logolar[y]) vurgula[y] = 'yok';
    else if (sorunlu[i as 0 | 1]) vurgula[y] = sorunlu[i as 0 | 1];
  });

  const bosMetin = s.logoYukleniyor ? 'Logolar indiriliyor…'
    : s.logoEksik.length ? 'Logo eksik; "Düzelt"ten yükle'
      : !s.foto ? 'Kapak fotoğrafını yükle' : 'Hazırlanıyor…';
  const eksikler = [
    ...(s.logo.kutuphaneHatasi ? [s.logo.kutuphaneHatasi] : []),
    ...s.logoEksik.map((ad) => `${ad} logosu arhaval.com'da yok ya da inmedi; aşağıdaki "Düzelt"ten yükle.`),
    ...(s.foto ? [] : ['Kapak fotoğrafı yüklenmedi.']),
  ];
  const sorunlar = [...s.donusumHatalari, ...s.denetim, ...s.sunucuUyarilari, ...(s.sunucuHatasi ? [s.sunucuHatasi] : [])];
  const hazir = Boolean(s.hazir) && eksikler.length === 0 && sorunlar.length === 0;

  const baslik = ozet ? <>{ozet.takimAd} <span className="mx-1 font-semibold tabular-nums">{ozet.skor}</span> {ozet.rakipAd}</> : 'Carousel';
  return (
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div className="space-y-3">
        <BitenMacKartlari
          ozetler={ozetler}
          yukleniyor={yukleniyor}
          hata={hata}
          seciliId={s.seciliId}
          logoYukleniyor={s.logoYukleniyor}
          onSec={sec}
        />
        {ozet && s.metinler && (
          <Panel aria-label="Kapak fotoğrafı">
            <PanelHeader title="Kapak fotoğrafı" hint="Maçtan bir fotoğraf; odağı önizlemeye tıklayarak seç" />
            <PanelBody className="pt-4">
              <FotoAlani foto={s.foto} hata={s.fotoHatasi} odak={s.odak} onFoto={s.fotoSec} onOdak={s.setOdak} />
            </PanelBody>
          </Panel>
        )}
      </div>

      <div ref={postPaneli} className="scroll-mt-6">
        <Panel aria-label="Carousel">
          <PanelHeader
            title={baslik}
            hint={ozet ? ozet.turnuvaSatiri : 'Sonuç, istatistik, kapanış'}
            actions={ozet && s.metinler ? <MacSonucuIndirDugmesi hazir={hazir} ilerleme={s.ilerleme} onIndir={s.hepsiniIndir} onEngel={s.pencereyiAc} /> : undefined}
          />
          {!ozet || !s.metinler ? (
            <PanelEmpty>{ozet ? 'Maç hazırlanıyor…' : 'Soldan paylaşacağın maçı seç; üç sayfa burada hazırlanır.'}</PanelEmpty>
          ) : (
            <MacSonucuIndir
              veriler={s.hazir}
              kapanis={s.kapanis}
              bosMetin={bosMetin}
              onDenetim={s.onDenetim}
              notlar={s.notlar}
              eksikler={eksikler}
              sorunlar={sorunlar}
              sunucuHatasi={Boolean(s.sunucuHatasi) || s.sunucuUyarilari.length > 0}
              dosyalar={s.dosyalar}
              onPencereAc={s.pencereyiAc}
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
        </Panel>
      </div>
      <KaydetPenceresi
        acik={s.pencereAcik}
        onKapat={s.pencereyiKapat}
        dosyalar={s.dosyalar}
        adlar={MAC_SONUCU_SAYFALARI.map((x) => SAYFA_ADI[x])}
        eksikler={eksikler}
        sorunlar={sorunlar}
      />
    </div>
  );
}
