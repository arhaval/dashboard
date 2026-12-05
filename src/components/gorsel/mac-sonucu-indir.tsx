'use client';

/**
 * Maç sonucu → post panelinin "Sayfalar" bölümü: üç sayfanın önizlemesi yan yana (mobilde alt alta),
 * altında TEK kontrol kutusu (eksikler + şablon uyarıları + sunucu hatası, ekibin diliyle) ve en altta
 * "Düzelt". İndirme düğmesi panelin başlık satırındadır (MacSonucuIndirDugmesi).
 * Şablon denetimi boş değilse düğme kapalıdır ve dosya teslim edilmez (kural gevşetilmez).
 */

import { useState } from 'react';
import { CheckCircle2, ChevronDown, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PanelBody } from '@/components/ui/panel';
import { GORSEL_CIKTILAR, GORSEL_MAC_SONUCU_CIKTI, GORSEL_SAYFA_GENISLIGI } from '@/constants/gorsel';
import { MAC_SONUCU_SABLONU, MAC_SONUCU_SAYFALARI, type MacSonucuSayfa, type MacSonucuSayfaVerisi } from '@/hooks/use-mac-sonucu';
import { cn } from '@/lib/utils';
import { KaydetKutusu } from './kaydet-kutusu';
import { SablonOnizleme } from './sablon-onizleme';
import { UyariListesi } from './uyari-listesi';

/** Önizleme denetimi indirilecek çıktının ölçeğinde (HD = 2): küçük logo/fotoğraf indirmeden önce görünür. */
const CIKTI_OLCEGI = GORSEL_CIKTILAR[GORSEL_MAC_SONUCU_CIKTI].genislik / GORSEL_SAYFA_GENISLIGI;
export const SAYFA_ADI: Record<MacSonucuSayfa, string> = { sonuc: '1 · Sonuç', tablo: '2 · İstatistik', kapanis: '3 · Kapanış' };
const TOPLAM = MAC_SONUCU_SAYFALARI.length;

interface MacSonucuIndirProps {
  veriler: MacSonucuSayfaVerisi | null;
  /** Kapanış sayfasının verisi; logo ve fotoğraf beklemez. */
  kapanis: MacSonucuSayfaVerisi['kapanis'] | null;
  bosMetin: string;
  onDenetim: Record<MacSonucuSayfa, (uyarilar: string[], notlar: string[]) => void>;
  /** Şablonun bilgi notları (ör. logo kontrastı düşük); indirmeyi durdurmaz. */
  notlar: string[];
  /** Sade Türkçe eksikler (ör. logo yok). */
  eksikler: string[];
  /** Ham: dönüşüm hataları + şablon denetimi + sunucu uyarıları/hatası. */
  sorunlar: string[];
  sunucuHatasi: boolean;
  /** Çizilmiş sayfalar (indirme sonrası); telefonda buradan kaydedilir. */
  dosyalar: File[] | null;
  /** Telefonda kaydetme penceresini yeniden açar. */
  onPencereAc: () => void;
  /** "Düzelt" bölümü; logo sorunu varsa açık gelir. */
  duzelt: React.ReactNode;
  duzeltAcik: boolean;
}

/**
 * Panel başlığındaki indirme düğmesi. Kontrol temiz değilken de basılabilir: dosya üretmez, sebebini
 * pencerede gösterir (onEngel). Telefonda kapalı düğmeye basınca hiçbir şey olmuyor, kişi "inmiyor"
 * sanıyordu (6 Ara 2026). Kural aynı: denetim temiz değilse dosya yok.
 */
export function MacSonucuIndirDugmesi({ hazir, ilerleme, onIndir, onEngel }: { hazir: boolean; ilerleme: number | null; onIndir: () => void; onEngel: () => void }) {
  return (
    <Button size="sm" variant={hazir ? 'default' : 'secondary'} disabled={ilerleme !== null} isLoading={ilerleme !== null} onClick={hazir ? onIndir : onEngel}>
      {ilerleme === null && <Download className="mr-2 h-4 w-4" />}
      {ilerleme === null ? `${TOPLAM} sayfayı indir (HD)` : `İndiriliyor ${ilerleme}/${TOPLAM}…`}
    </Button>
  );
}

export function MacSonucuIndir(p: MacSonucuIndirProps) {
  // Tam denetimli: yalnız başlığa tıklama kişinin seçimidir (toggle olayı programlı açılışta da gelir,
  // uyarı o arada titrerse "kapalı" diye kaydediliyordu). Seçim yoksa logo sorunu varken açık.
  const [elle, setElle] = useState<boolean | null>(null);
  const duzeltAcik = elle ?? p.duzeltAcik;
  const temiz = p.eksikler.length === 0 && p.sorunlar.length === 0;
  return (
    <>
      <PanelBody className="flex flex-col gap-4 pt-4">
        <div className="flex flex-wrap gap-2">
          {MAC_SONUCU_SAYFALARI.map((s) => (
            <figure key={s} className="flex flex-col gap-2">
              <SablonOnizleme sablon={MAC_SONUCU_SABLONU[s]} format="post" veri={p.veriler?.[s] ?? (s === 'kapanis' ? p.kapanis : null)} onDenetim={p.onDenetim[s]} bosMetin={p.bosMetin} baslik={SAYFA_ADI[s]} boy="mini" olcek={CIKTI_OLCEGI} />
              <figcaption className="text-[11px] text-[var(--color-text-muted)]">{SAYFA_ADI[s]}</figcaption>
            </figure>
          ))}
        </div>

        {temiz ? (
          p.veriler && (
            <p role="status" className="flex items-center gap-2 text-sm text-[var(--color-success)]">
              <CheckCircle2 className="h-4 w-4" />Kontrol tamam; indirebilirsin. Hiza inen dosyada sunucuda ölçülerek yapılır.
            </p>
          )
        ) : (
          <UyariListesi baslik="İndirmeden önce" cumleler={p.eksikler} maddeler={p.sorunlar} ton={p.sunucuHatasi ? 'hata' : 'uyari'} />
        )}
        {p.dosyalar && <KaydetKutusu dosyalar={p.dosyalar} adlar={MAC_SONUCU_SAYFALARI.map((s) => SAYFA_ADI[s])} onPencereAc={p.onPencereAc} />}
        <UyariListesi baslik="Paylaşmadan önce bak" maddeler={p.veriler ? p.notlar : []} ton="bilgi" />
      </PanelBody>

      <details open={duzeltAcik} className="border-t border-[var(--color-border)]">
        <summary
          onClick={(e) => { e.preventDefault(); setElle(!duzeltAcik); }}
          className="flex cursor-pointer select-none list-none items-center justify-between gap-2 px-4 py-3 text-sm font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-bg-tertiary)] [&::-webkit-details-marker]:hidden"
        >
          <span>Düzelt <span className="font-normal text-[var(--color-text-muted)]">· yazı ya da logo, yalnız bu post</span></span>
          <ChevronDown aria-hidden className={cn('h-4 w-4 text-[var(--color-text-muted)] transition-transform', duzeltAcik && 'rotate-180')} />
        </summary>
        <PanelBody>{p.duzelt}</PanelBody>
      </details>
    </>
  );
}
