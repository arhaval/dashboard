'use client';

/**
 * Carousel sayfaları çizildikten sonra kaydetme: masaüstünde panel içi kutu, telefonda pencere.
 *
 * Telefon tarayıcıları dokunuştan sonra kendiliğinden başlayan 2. ve 3. indirmeyi engeller; ana ekrana
 * eklenmiş uygulamada (PWA, özellikle iPhone) indirme bağlantıları hiç çalışmaz (4 Ara 2026). Panel içi
 * kutu telefonda sayfanın altında kalıp gözden kaçıyordu ("telefona inmiyor", 6 Ara 2026): telefonda
 * çizim bitince KaydetPenceresi kendiliğinden açılır. Yollar:
 *  - "Fotoğraflara kaydet": paylaşım menüsünü üç dosyayla açar (Web Share API); iPhone'da "Resimleri Kaydet",
 *    Android'de galeri/dosyalar. PWA'da da çalışır.
 *  - Sayfa başına "Kaydet": aynı menü tek dosyayla (çoklu paylaşımı kabul etmeyen uygulamalar için).
 *  - Önizlemeye dokun → tam boy; uzun basıp "Fotoğraflara Ekle". Her yerde çalışır.
 *  - "İndir": dosya bağlantısı (tarayıcıda ve masaüstünde; PWA'da çalışmadığı için gösterilmez).
 */

import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Download, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { DurumSatiri } from './durum-satiri';
import { UyariListesi } from './uyari-listesi';

const BAG = 'inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs font-medium text-[var(--color-text-secondary)] hover:border-[var(--color-border-hover)] hover:text-[var(--color-text-primary)]';

/** Ana ekrana eklenmiş uygulama (PWA) içinde mi. */
function uygulamaIcinde(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}
const paylasabilir = (files: File[]) => typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' && navigator.canShare({ files });

/** Dosyaların geçici adresleri ve paylaşım; iki görünüm de bunu kullanır. */
function useKaydet(dosyalar: File[]) {
  const [hata, setHata] = useState<string | null>(null);
  const adresler = useMemo(() => dosyalar.map((d) => URL.createObjectURL(d)), [dosyalar]);
  useEffect(() => () => adresler.forEach((u) => URL.revokeObjectURL(u)), [adresler]);
  const paylas = async (files: File[]) => {
    setHata(null);
    try {
      await navigator.share({ files });
    } catch (e) {
      // Kişi menüyü kapattıysa (AbortError) hata değil; başka sebepse söylenir, uzun basma yolu duruyor.
      if (!(e instanceof DOMException && e.name === 'AbortError')) setHata('Paylaşım menüsü açılamadı. Görsele dokun, açılınca uzun basıp "Fotoğraflara Ekle" de.');
    }
  };
  return { hata, adresler, paylas, pwa: uygulamaIcinde() };
}

interface KaydetProps {
  dosyalar: File[];
}

const SAYFA: [RegExp, string][] = [[/-1-Sonuc-/, '1 · Sonuç'], [/-2-Istatistik-/, '2 · İstatistik'], [/-3-Kapanis-/, '3 · Kapanış'], [/^Haber-/, 'Haber']];
/** Dosya adından kısa etiket: "1 · Sonuç · YouTube". */
export function dosyaEtiketi(ad: string): string {
  const sayfa = SAYFA.find(([d]) => d.test(ad))?.[1] ?? ad.replace(/\.png$/, '');
  const tur = /-youtube-/.test(ad) ? 'YouTube' : /-instagram-/.test(ad) ? 'Instagram' : '';
  return tur ? `${sayfa} · ${tur}` : sayfa;
}

/**
 * Panel içi kutu. Masaüstünde dosyalar zaten indi, bağlantılar yeniden indirmek için. Telefonda
 * kaydetme penceresini yeniden açan düğme (pencere kapatıldıysa).
 */
export function KaydetKutusu({ dosyalar, onPencereAc }: KaydetProps & { onPencereAc: () => void }) {
  const { adresler } = useKaydet(dosyalar);
  const telefon = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
  return (
    <div role="status" className="flex flex-wrap items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-sunken)] p-3">
      <span className="mr-2 flex items-center gap-2 text-sm text-[var(--color-success)]"><CheckCircle2 className="h-4 w-4" />{dosyalar.length} görsel hazır (Instagram + YouTube)</span>
      {telefon ? (
        <Button size="sm" onClick={onPencereAc}><Share2 className="mr-2 h-4 w-4" />Kaydet</Button>
      ) : dosyalar.map((d, i) => (
        <a key={d.name} href={adresler[i]} download={d.name} className={BAG}><Download className="h-3.5 w-3.5" />{dosyaEtiketi(d.name)}</a>
      ))}
    </div>
  );
}

interface KaydetPenceresiProps {
  acik: boolean;
  onKapat: () => void;
  dosyalar: File[] | null;
  /** Dosya yoksa sebepler: sade Türkçe cümleler (ör. kapak yok) ve ham uyarılar (ekibin diline çevrilir). */
  eksikler: string[];
  sorunlar: string[];
}

/** Telefon: çizim bitince açılan pencere. */
export function KaydetPenceresi({ acik, onKapat, dosyalar, eksikler, sorunlar }: KaydetPenceresiProps) {
  const liste = useMemo(() => dosyalar ?? [], [dosyalar]);
  const { hata, adresler, paylas, pwa } = useKaydet(liste);
  const [buyuk, setBuyuk] = useState<number | null>(null);
  const hepsi = paylasabilir(liste);

  if (!dosyalar) {
    return (
      <Dialog open={acik} onClose={onKapat} title="Henüz indirilemez" description="Dosya üretilmedi. Aşağıdakini düzeltince yeniden dene.">
        <div className="flex flex-col gap-4">
          <UyariListesi
            baslik="Sebep"
            cumleler={eksikler}
            maddeler={eksikler.length || sorunlar.length ? sorunlar : ['Dosyalar hazırlanamadı (sebep bildirilmedi). Bir kez daha "3 sayfayı indir"e bas; tekrarlarsa haber ver.']}
            ton="hata"
          />
          <p className="text-xs text-[var(--color-text-muted)]">Logo sorunu varsa panelde &quot;Düzelt&quot; açık: o takımın logosunu yükle (SVG ya da 1000 px üstü PNG); takıma kaydedilir, bir daha sorulmaz.</p>
          <Button className="w-full" data-autofocus onClick={onKapat}>Tamam, düzelteyim</Button>
        </div>
      </Dialog>
    );
  }
  return (
    <Dialog open={acik} onClose={onKapat} title={`${liste.length} görsel hazır`} description="Fotoğraflara kaydet ya da tek tek al.">
      <div className="flex flex-col gap-4">
        {hepsi && (
          <Button size="lg" className="w-full" data-autofocus onClick={() => void paylas(liste)}>
            <Share2 className="mr-2 h-4 w-4" />Fotoğraflara kaydet ({liste.length})
          </Button>
        )}
        <ul className="flex flex-col divide-y divide-[var(--color-border)] rounded-[var(--radius-md)] border border-[var(--color-border)]">
          {liste.map((d, i) => (
            <li key={d.name} className="flex items-center gap-3 p-3">
              <button type="button" onClick={() => setBuyuk(buyuk === i ? null : i)} aria-label={`${dosyaEtiketi(d.name)}: tam boy göster`} className="shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element -- yerel blob adresi */}
                <img src={adresler[i]} alt="" className="h-16 w-12 rounded-[var(--radius-sm)] border border-[var(--color-border)] object-cover" />
              </button>
              <span className="min-w-0 flex-1 truncate text-sm text-[var(--color-text-primary)]">{dosyaEtiketi(d.name)}</span>
              {paylasabilir([d]) && (
                <button type="button" className={BAG} onClick={() => void paylas([d])}><Share2 className="h-3.5 w-3.5" />Kaydet</button>
              )}
              {!pwa && (
                <a href={adresler[i]} download={d.name} className={BAG} aria-label={`${dosyaEtiketi(d.name)} indir`}><Download className="h-3.5 w-3.5" />İndir</a>
              )}
            </li>
          ))}
        </ul>
        <p className="text-xs text-[var(--color-text-muted)]">Olmazsa küçük görsele dokun; açılınca üstüne uzun bas, &quot;Fotoğraflara Ekle&quot; de.</p>
        {buyuk !== null && (
          // eslint-disable-next-line @next/next/no-img-element -- yerel blob adresi; tam boy, uzun basıp kaydetmek için
          <img src={adresler[buyuk]} alt={dosyaEtiketi(liste[buyuk].name)} className="block w-full rounded-[var(--radius-sm)] border border-[var(--color-border)]" />
        )}
        {hata && <DurumSatiri tur="hata">{hata}</DurumSatiri>}
      </div>
    </Dialog>
  );
}
