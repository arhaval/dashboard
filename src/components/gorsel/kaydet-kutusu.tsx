'use client';

/**
 * Carousel sayfaları çizildikten sonra: kaydetme kutusu.
 *
 * Telefon tarayıcıları dokunuştan sonra kendiliğinden başlayan 2. ve 3. indirmeyi engeller. Bu yüzden
 * dosyalar hazır tutulur:
 *  - "Hepsini kaydet": paylaşım menüsünü açar (Web Share API, dosyalarla); iPhone'da "Resimleri Kaydet",
 *    Android'de galeri/dosyalar. Her dokunuş yeni bir kullanıcı eylemi olduğu için engellenmez.
 *  - Her sayfa için ayrı indirme bağlantısı (paylaşım desteklenmezse ya da tek sayfa istenirse).
 * Bilgisayarda dosyalar zaten kendiliğinden iner; bağlantılar yeniden indirmek içindir.
 */

import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Download, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DurumSatiri } from './durum-satiri';

interface KaydetKutusuProps {
  dosyalar: File[];
  /** Bağlantı etiketleri, dosya sırasıyla (ör. "1 · Sonuç"). */
  adlar: string[];
}

export function KaydetKutusu({ dosyalar, adlar }: KaydetKutusuProps) {
  const [hata, setHata] = useState<string | null>(null);
  const adresler = useMemo(() => dosyalar.map((d) => URL.createObjectURL(d)), [dosyalar]);
  useEffect(() => () => adresler.forEach((u) => URL.revokeObjectURL(u)), [adresler]);
  // Paylaşım menüsü yalnız telefon/tablette (masaüstünde dosyalar zaten kendiliğinden iner).
  const paylasilir = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
    && typeof navigator.canShare === 'function' && navigator.canShare({ files: dosyalar });

  const paylas = async () => {
    setHata(null);
    try {
      await navigator.share({ files: dosyalar });
    } catch (e) {
      // Kişi menüyü kapattıysa (AbortError) hata değil; başka bir sebepse söylenir, bağlantılar duruyor.
      if (!(e instanceof DOMException && e.name === 'AbortError')) setHata('Paylaşım menüsü açılamadı; aşağıdan sayfaları tek tek indir.');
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
          <li key={d.name}>
            <a
              href={adresler[i]}
              download={d.name}
              className="inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs font-medium text-[var(--color-text-secondary)] hover:border-[var(--color-border-hover)] hover:text-[var(--color-text-primary)]"
            >
              <Download className="h-3.5 w-3.5" />{adlar[i] ?? d.name}
            </a>
          </li>
        ))}
      </ul>
      {hata && <DurumSatiri tur="hata">{hata}</DurumSatiri>}
    </div>
  );
}
