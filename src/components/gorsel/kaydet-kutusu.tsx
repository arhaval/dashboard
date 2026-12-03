'use client';

/**
 * Carousel sayfaları çizildikten sonra: kaydetme kutusu.
 *
 * Telefon tarayıcıları dokunuştan sonra kendiliğinden başlayan 2. ve 3. indirmeyi engeller; ana ekrana
 * eklenmiş uygulamada (PWA, özellikle iPhone) indirme bağlantıları hiç çalışmaz (4 Ara 2026). Bu yüzden
 * dosyalar hazır tutulur ve üç yol sunulur:
 *  - "Hepsini kaydet": paylaşım menüsünü dosyalarla açar (Web Share API); iPhone'da "Resimleri Kaydet",
 *    Android'de galeri/dosyalar. PWA'da da çalışır.
 *  - "Göster": görsel tam boy açılır; uzun basıp "Fotoğraflara Ekle" / "Resmi indir". Her yerde çalışır.
 *  - "İndir": dosya bağlantısı (tarayıcıda ve masaüstünde; PWA'da gösterilmez, çalışmadığı için).
 * Masaüstünde dosyalar zaten kendiliğinden iner; buradaki bağlantılar yeniden indirmek içindir.
 */

import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Download, Eye, EyeOff, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DurumSatiri } from './durum-satiri';

interface KaydetKutusuProps {
  dosyalar: File[];
  /** Sayfa etiketleri, dosya sırasıyla (ör. "1 · Sonuç"). */
  adlar: string[];
}

const BAG = 'inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs font-medium text-[var(--color-text-secondary)] hover:border-[var(--color-border-hover)] hover:text-[var(--color-text-primary)]';

/** Ana ekrana eklenmiş uygulama (PWA) içinde mi. */
function uygulamaIcinde(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function KaydetKutusu({ dosyalar, adlar }: KaydetKutusuProps) {
  const [hata, setHata] = useState<string | null>(null);
  const [acik, setAcik] = useState<number | null>(null);
  const adresler = useMemo(() => dosyalar.map((d) => URL.createObjectURL(d)), [dosyalar]);
  useEffect(() => () => adresler.forEach((u) => URL.revokeObjectURL(u)), [adresler]);

  const pwa = uygulamaIcinde();
  const dokunmatik = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
  // Paylaşım menüsü telefonda/tablette ve uygulama içinde (masaüstü tarayıcıda dosyalar zaten iner).
  const paylasilir = (dokunmatik || pwa) && typeof navigator !== 'undefined'
    && typeof navigator.canShare === 'function' && navigator.canShare({ files: dosyalar });

  const paylas = async () => {
    setHata(null);
    try {
      await navigator.share({ files: dosyalar });
    } catch (e) {
      // Kişi menüyü kapattıysa (AbortError) hata değil; başka bir sebepse söylenir, "Göster" yolu duruyor.
      if (!(e instanceof DOMException && e.name === 'AbortError')) setHata('Paylaşım menüsü açılamadı. Sayfaları "Göster" ile aç, görsele uzun basıp kaydet.');
    }
  };

  return (
    <div role="status" className="flex flex-col gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-sunken)] p-4">
      <p className="flex items-center gap-2 text-sm text-[var(--color-success)]">
        <CheckCircle2 className="h-4 w-4" />{dosyalar.length} görsel hazır
      </p>
      {paylasilir && (
        <Button size="sm" className="self-start" onClick={() => void paylas()}>
          <Share2 className="mr-2 h-4 w-4" />Hepsini kaydet
        </Button>
      )}
      <ul className="flex flex-wrap gap-2">
        {dosyalar.map((d, i) => (
          <li key={d.name} className="flex gap-2">
            <button type="button" className={BAG} aria-expanded={acik === i} onClick={() => setAcik(acik === i ? null : i)}>
              {acik === i ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}{adlar[i] ?? d.name}
            </button>
            {!pwa && (
              <a href={adresler[i]} download={d.name} className={BAG} aria-label={`${adlar[i] ?? d.name} indir`}>
                <Download className="h-3.5 w-3.5" />İndir
              </a>
            )}
          </li>
        ))}
      </ul>
      {acik !== null && (
        <figure className="flex flex-col gap-2">
          <figcaption className="text-xs text-[var(--color-text-muted)]">
            Görsele uzun bas, &quot;Fotoğraflara Ekle&quot; ya da &quot;Resmi indir&quot; de.
          </figcaption>
          {/* eslint-disable-next-line @next/next/no-img-element -- yerel blob adresi; tam boy, uzun basıp kaydetmek için */}
          <img src={adresler[acik]} alt={adlar[acik] ?? dosyalar[acik].name} className="block w-full max-w-md rounded-[var(--radius-sm)] border border-[var(--color-border)]" />
        </figure>
      )}
      {hata && <DurumSatiri tur="hata">{hata}</DurumSatiri>}
    </div>
  );
}
