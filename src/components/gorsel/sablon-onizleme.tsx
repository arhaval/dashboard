'use client';

/**
 * Şablonun canlı önizlemesi. Sunucunun çizdiği HTML'in aynısı iframe'de açılır,
 * veri postMessage ile gönderilir; şablonun denetim uyarıları geri gelir.
 * Önizlemede görülen, inen dosyanın birebir aynısıdır (zemin dahil).
 */

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { GORSEL_MESAJ, GORSEL_SABLONLAR, type GorselFormat, type GorselSablon } from '@/constants/gorsel';
import type { GorselRenderIstek } from '@/lib/validations/gorsel';

const GECIKME_MS = 200;

/** 1080 px genişlikteki sayfa ekrana ölçeklenir: telefonda .3, geniş ekranda .375. */
const BOYUT: Record<GorselFormat, { kutu: string; cerceve: string }> = {
  post: {
    kutu: 'h-[432px] w-[324px] sm:h-[540px] sm:w-[405px]',
    cerceve: 'h-[1440px] w-[1080px] scale-[.3] sm:scale-[.375]',
  },
  hikaye: {
    kutu: 'h-[432px] w-[243px] sm:h-[540px] sm:w-[303.75px]',
    cerceve: 'h-[1920px] w-[1080px] scale-[.225] sm:scale-[.28125]',
  },
};

interface SablonOnizlemeProps {
  sablon: GorselSablon;
  format: GorselFormat;
  veri: GorselRenderIstek['veri'] | null;
  onDenetim: (uyarilar: string[], notlar: string[]) => void;
  /** Veri yokken ortada yazan metin. */
  bosMetin?: string;
  /** Ekran okuyucu için önizlemenin adı. */
  baslik?: string;
  /**
   * Denetim ölçeği: teslim genişliği / 1080 (HD = 2). Şablon "kaynağından büyük" (logo, fotoğraf) denetimini
   * buna göre yapar. Verilmezse 1; sunucu HD'de 2 ile çizdiği için önizleme geçip dosya reddediliyordu
   * (küçük logo, 6 Ara 2026). İndirilecek çıktının ölçeği verilmeli.
   */
  olcek?: number;
  /** 'kucuk': .2667 ölçek (288 px). 'mini': .2 ölçek (216 px), carousel'ın üç sayfası dar sütunda yan yana. */
  boy?: 'normal' | 'kucuk' | 'mini';
}

/** Carousel önizlemesi: 1080 → 288 px (yalnız post). */
const KUCUK = { kutu: 'h-[384px] w-[288px]', cerceve: 'h-[1440px] w-[1080px] scale-[.266667]' };
const MINI = { kutu: 'h-[288px] w-[216px]', cerceve: 'h-[1440px] w-[1080px] scale-[.2]' };

export function SablonOnizleme({ sablon, format, veri, onDenetim, bosMetin = 'Önizleme için formu doldur', baslik = 'Görsel önizlemesi', boy = 'normal', olcek = 1 }: SablonOnizlemeProps) {
  const cerceve = useRef<HTMLIFrameElement>(null);
  const [hazir, setHazir] = useState(false);

  useEffect(() => {
    const dinle = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== cerceve.current?.contentWindow) return;
      if (e.data?.tip === GORSEL_MESAJ.hazir) setHazir(true);
      if (e.data?.tip === GORSEL_MESAJ.denetim) {
        const liste = (x: unknown) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string') : []);
        onDenetim(liste(e.data.uyarilar), liste(e.data.notlar));
      }
    };
    window.addEventListener('message', dinle);
    return () => window.removeEventListener('message', dinle);
  }, [onDenetim]);

  useEffect(() => {
    if (!hazir || !veri) return;
    const zamanlayici = setTimeout(() => {
      cerceve.current?.contentWindow?.postMessage({ tip: GORSEL_MESAJ.veri, veri: { ...veri, olcek } }, window.location.origin);
    }, GECIKME_MS);
    return () => clearTimeout(zamanlayici);
  }, [hazir, veri, olcek]);

  const boyut = format !== 'post' || boy === 'normal' ? BOYUT[format] : boy === 'mini' ? MINI : KUCUK;
  return (
    <div className={cn('relative overflow-hidden rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-sunken)]', boyut.kutu)}>
      <iframe
        ref={cerceve}
        title={baslik}
        src={`/api/gorsel/varlik/${GORSEL_SABLONLAR[sablon].dosya}?onizleme=1`}
        className={cn('pointer-events-none origin-top-left border-0', boyut.cerceve)}
      />
      {!veri && (
        <div className="absolute inset-0 flex items-center justify-center bg-[var(--color-surface-sunken)] p-6 text-center text-sm text-[var(--color-text-muted)]">
          {bosMetin}
        </div>
      )}
    </div>
  );
}
