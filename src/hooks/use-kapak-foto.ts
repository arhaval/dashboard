'use client';

/**
 * Görsel Stüdyosu: postun fotoğrafı ve kırpma odağı (maç sonucu kapağı, haber fotoğrafı).
 * Fotoğraf tarayıcıda hazırlanır (gorselMacService.fotoHazirla: istek bütçesine sığacak boya
 * küçültülür, asla büyütülmez); boyutu ölçülür; odak (0–1) önizlemeye tıklanarak seçilir.
 */

import { useCallback, useState } from 'react';
import { gorselMacService } from '@/services/gorsel-mac.service';

export interface KapakFoto { veri: string; ad: string; genislik: number; yukseklik: number }
export type Odak = { x: number; y: number };

function boyutOku(veri: string): Promise<{ genislik: number; yukseklik: number }> {
  return new Promise((coz) => {
    const im = new Image();
    im.onload = () => coz({ genislik: im.naturalWidth, yukseklik: im.naturalHeight });
    im.onerror = () => coz({ genislik: 0, yukseklik: 0 });
    im.src = veri;
  });
}

export function useKapakFoto() {
  const [foto, setFoto] = useState<KapakFoto | null>(null);
  const [fotoHatasi, setFotoHatasi] = useState<string | null>(null);
  const [odak, setOdak] = useState<Odak>({ x: 0.5, y: 0.5 });

  const fotoSec = useCallback(async (dosya: File) => {
    setFotoHatasi(null);
    const s = await gorselMacService.fotoHazirla(dosya);
    if (!s.ok) { setFotoHatasi(s.hata); return; }
    setFoto({ veri: s.foto, ad: dosya.name, ...(await boyutOku(s.foto)) });
    setOdak({ x: 0.5, y: 0.5 });
  }, []);

  return { foto, fotoHatasi, odak, setOdak, fotoSec };
}
