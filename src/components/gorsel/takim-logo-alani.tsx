'use client';

/**
 * Maç sonucu → Düzelt → bir takımın logosu. Yüklenen logo takıma KALICI kaydedilir (panelin kaydı);
 * aynı takımın sonraki maçlarında kendiliğinden gelir. arhaval.com'a yazılmaz.
 * Logonun nereden geldiği yazar: takıma kayıtlı / yalnız bu post / arhaval.com.
 * Yoksa, HD için küçükse ya da zeminde görünmüyorsa (sorun) sarı uyarıyla öne çıkar; logo hiçbir
 * zaman büyütülmez ya da kendiliğinden değiştirilmez.
 */

import { useState } from 'react';
import { Trash2, Upload } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { LogoKokeni, LogoYeri } from '@/hooks/use-takim-logolari';
import type { LogoSorunu } from '@/lib/gorsel/uyari';
import { cn } from '@/lib/utils';
import { DurumSatiri } from './durum-satiri';

const LOGO_TURLERI = ['image/png', 'image/svg+xml', 'image/webp'];
const LOGO_AZAMI_BAYT = 2 * 1024 * 1024;
const SORUN: Record<LogoSorunu | 'yok', string> = {
  yok: 'Logo yok; yükle (SVG ya da 800 px üstü PNG).',
  kucuk: 'HD için küçük; logo büyütülmez. Daha büyük bir dosya yükle (SVG ya da 800 px üstü PNG).',
  kontrast: 'Bulunduğu zeminde görünmüyor ve beyaz sürümü yok. Zemine uygun (ör. beyaz) bir logo yükle.',
};
const KOKEN: Record<LogoKokeni, { etiket: string; ton: 'success' | 'warning' | 'neutral' }> = {
  kayitli: { etiket: 'Takıma kayıtlı', ton: 'success' },
  post: { etiket: 'Yalnız bu post', ton: 'warning' },
  veri: { etiket: "arhaval.com'dan", ton: 'neutral' },
};

interface TakimLogoAlaniProps {
  yer: LogoYeri;
  ad: string;
  logo: string | null;
  koken: LogoKokeni | null;
  sorun: LogoSorunu | 'yok' | null;
  onYukle: (yer: LogoYeri, logo: string) => void;
  onKaydiSil: (yer: LogoYeri) => void;
}

export function TakimLogoAlani({ yer, ad, logo, koken, sorun, onYukle, onKaydiSil }: TakimLogoAlaniProps) {
  const [hata, setHata] = useState<string | null>(null);
  const sec = (dosya: File | undefined) => {
    setHata(null);
    if (!dosya) return;
    if (!LOGO_TURLERI.includes(dosya.type)) { setHata('Logo PNG, SVG ya da WebP olmalı.'); return; }
    if (dosya.size > LOGO_AZAMI_BAYT) { setHata('Logo en fazla 2 MB olabilir.'); return; }
    const o = new FileReader();
    o.onload = () => { if (typeof o.result === 'string') onYukle(yer, o.result); };
    o.onerror = () => setHata('Dosya okunamadı.');
    o.readAsDataURL(dosya);
  };
  const src = logo && !logo.startsWith('data:') ? `/api/gorsel/varlik/${logo}` : logo;
  return (
    <div className={cn('flex min-w-0 flex-col gap-2', sorun && 'rounded-[var(--radius-sm)] border border-[var(--color-warning)] bg-[var(--color-warning-muted)] p-3')}>
      <span className="flex flex-wrap items-center gap-2 text-sm font-medium text-[var(--color-text-primary)]">
        {ad} logosu
        {koken && <Badge tone={KOKEN[koken].ton} size="sm">{KOKEN[koken].etiket}</Badge>}
      </span>
      {sorun && <span className="text-xs text-[var(--color-warning)]">{SORUN[sorun]}</span>}
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-text-primary)]">
          {/* eslint-disable-next-line @next/next/no-img-element -- data URL ya da yetkili varlık; carousel'daki beyaz kutunun aynısı */}
          {src ? <img src={src} alt={`${ad} logosu`} className="max-h-11 max-w-11 object-contain" /> : <span className="text-xs text-[var(--color-bg-primary)]">yok</span>}
        </span>
        <label className="relative inline-flex cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3 py-2 text-sm text-[var(--color-text-primary)] hover:border-[var(--color-border-hover)] focus-within:ring-2 focus-within:ring-[var(--color-accent)]">
          <Upload className="h-4 w-4" />{logo ? 'Değiştir' : 'Logo yükle'}
          <input type="file" accept={LOGO_TURLERI.join(',')} className="sr-only" onChange={(e) => { sec(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        {(koken === 'kayitli' || koken === 'post') && (
          <Button variant="ghost" size="sm" onClick={() => onKaydiSil(yer)} title="Kaydı sil; arhaval.com logosuna dön">
            <Trash2 className="mr-1 h-4 w-4" />{koken === 'kayitli' ? 'Kaydı sil' : 'Geri al'}
          </Button>
        )}
      </div>
      <span className="text-xs text-[var(--color-text-muted)]">Yüklenen logo bu takıma kaydedilir; sonraki maçlarda kendiliğinden gelir.</span>
      {hata && <DurumSatiri tur="hata">{hata}</DurumSatiri>}
    </div>
  );
}
