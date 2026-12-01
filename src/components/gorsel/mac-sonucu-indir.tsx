'use client';

/**
 * Maç sonucu → adım 3: sayfaların önizlemesi yan yana (mobilde alt alta), altında TEK kontrol kutusu
 * (eksikler + şablon uyarıları + sunucu hatası, ekibin diliyle) ve tek "indir" düğmesi (1/n ilerleme).
 * Şablon denetimi boş değilse düğme kapalıdır ve dosya teslim edilmez (kural gevşetilmez).
 * "Düzelt" bölümü yazıları ve logoları yalnız bu post için değiştirir.
 */

import { useState } from 'react';
import { CheckCircle2, Download, PencilLine } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MAC_SONUCU_SABLONU, MAC_SONUCU_SAYFALARI, type MacSonucuSayfa, type MacSonucuSayfaVerisi } from '@/hooks/use-mac-sonucu';
import { SablonOnizleme } from './sablon-onizleme';
import { UyariListesi } from './uyari-listesi';

const SAYFA_ADI: Record<MacSonucuSayfa, string> = { sonuc: '1. sayfa · Sonuç', tablo: '2. sayfa · İstatistik', kapanis: '3. sayfa · Kapanış' };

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
  ilerleme: number | null;
  onIndir: () => void;
  /** "Düzelt" bölümü; logo eksikse açık gelir. */
  duzelt: React.ReactNode;
  duzeltAcik: boolean;
}

export function MacSonucuIndir(p: MacSonucuIndirProps) {
  // Tam denetimli: yalnız başlığa tıklama kişinin seçimidir (toggle olayı programlı açılışta da gelir,
  // uyarı o arada titrerse "kapalı" diye kaydediliyordu). Seçim yoksa logo sorunu varken açık.
  const [elle, setElle] = useState<boolean | null>(null);
  const duzeltAcik = elle ?? p.duzeltAcik;
  const toplam = MAC_SONUCU_SAYFALARI.length;
  const temiz = p.eksikler.length === 0 && p.sorunlar.length === 0;
  const kapali = !p.veriler || !temiz || p.ilerleme !== null;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:flex-wrap sm:items-start sm:justify-center xl:justify-start">
        {MAC_SONUCU_SAYFALARI.map((s) => (
          <figure key={s} className="flex flex-col gap-2">
            <SablonOnizleme sablon={MAC_SONUCU_SABLONU[s]} format="post" veri={p.veriler?.[s] ?? (s === 'kapanis' ? p.kapanis : null)} onDenetim={p.onDenetim[s]} bosMetin={p.bosMetin} baslik={SAYFA_ADI[s]} boy="kucuk" />
            <figcaption className="text-xs text-[var(--color-text-muted)]">{SAYFA_ADI[s]}</figcaption>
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

      <UyariListesi baslik="Paylaşmadan önce bak" maddeler={p.veriler ? p.notlar : []} ton="bilgi" />

      <Button size="lg" className="w-full sm:w-auto sm:self-start" disabled={kapali} isLoading={p.ilerleme !== null} onClick={p.onIndir}>
        {p.ilerleme === null && <Download className="mr-2 h-4 w-4" />}
        {p.ilerleme === null ? `${toplam} sayfayı indir (HD)` : `İndiriliyor ${p.ilerleme}/${toplam}…`}
      </Button>

      <details open={duzeltAcik} className="group rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-sunken)]">
        <summary onClick={(e) => { e.preventDefault(); setElle(!duzeltAcik); }} className="flex cursor-pointer select-none items-center gap-2 p-4 text-sm font-medium text-[var(--color-text-primary)] hover:text-[var(--color-text-secondary)]">
          <PencilLine className="h-4 w-4" />Düzelt: yazı ya da logo (yalnız bu post)
        </summary>
        <div className="px-4 pb-4">{p.duzelt}</div>
      </details>
    </div>
  );
}
