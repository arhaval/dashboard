'use client';

/**
 * Görsel Stüdyosu: sunucuda çizdirip PNG'yi indirir.
 * Şablon denetimi uyarı verirse (422) dosya inmez, uyarılar döner.
 *
 * `ciz` dosyayı yalnız hazırlar (indirmez): carousel'da üç sayfa önce çizilir, sonra tek dokunuşla kaydedilir.
 * Telefon tarayıcıları dokunuştan sonra kendiliğinden başlayan 2. ve 3. indirmeyi engeller (4 Ara 2026).
 */

import { useCallback, useState } from 'react';
import type { GorselCikti, GorselSablon } from '@/constants/gorsel';
import type { GorselRenderIstek } from '@/lib/validations/gorsel';
import { zipOku, zipYaz } from '@/lib/zip';

interface IndirDurumu {
  calisan: GorselCikti | null;
  hata: string | null;
  uyarilar: string[];
}

function dosyaAdiniOku(baslik: string | null, yedek: string): string {
  const m = baslik?.match(/filename="([^"]+)"/);
  return m ? m[1] : yedek;
}

/** Sunucunun hata mesajı; JSON değilse (ör. Vercel'in zaman aşımı/bellek sayfası) kodu ve ilk satırı. */
async function hataMesaji(yanit: Response): Promise<string> {
  const metin = await yanit.text().catch(() => '');
  try {
    const govde = JSON.parse(metin) as { error?: unknown };
    if (typeof govde.error === 'string') return govde.error;
  } catch {
    // JSON değil
  }
  const ozet = metin.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
  return `Görsel üretilemedi (HTTP ${yanit.status}${ozet ? `: ${ozet}` : ''}).`;
}

/** Blob'u dosya olarak indirir. Adres hemen bırakılmaz: iOS Safari indirmeyi tıklamadan sonra başlatıyor. */
export function indirt(blob: Blob, ad: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = ad;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * Birden çok dosyayı tek zip olarak indirir (Instagram + YouTube; carousel'ın bütün sayfaları).
 * Tek dosyaysa olduğu gibi iner.
 */
export async function hepsiniZipleIndir(dosyalar: File[], zipAdi: string) {
  if (dosyalar.length === 1) { indirt(dosyalar[0], dosyalar[0].name); return; }
  const zip = zipYaz(await Promise.all(dosyalar.map(async (d) => ({ ad: d.name, veri: new Uint8Array(await d.arrayBuffer()) }))));
  indirt(new Blob([zip], { type: 'application/zip' }), zipAdi);
}

/** Vercel istek gövdesi sınırı 4.5 MB; JSON'un kendisi için pay bırakılır. */
const ISTEK_AZAMI = 4_300_000;

export function useGorselIndir(sablon: GorselSablon) {
  const [durum, setDurum] = useState<IndirDurumu>({ calisan: null, hata: null, uyarilar: [] });

  /** Sunucuda çizer, dosyayı döndürür (indirmez). `digerSablon`: carousel'da başka şablonun sayfası (ör. kapanış). */
  const ciz = useCallback(async (cikti: GorselCikti, veri: GorselRenderIstek['veri'], digerSablon?: GorselSablon): Promise<File[] | null> => {
    const sablonu = digerSablon ?? sablon;
    setDurum({ calisan: cikti, hata: null, uyarilar: [] });
    const govde = JSON.stringify({ sablon: sablonu, cikti, veri });
    // Vercel fonksiyonu 4.5 MB'tan büyük gövdeyi 413 ile reddeder; önceden, anlaşılır cümleyle durdur.
    if (govde.length > ISTEK_AZAMI) {
      setDurum({ calisan: null, hata: `Gönderilecek veri çok büyük (${(govde.length / 1048576).toFixed(1)} MB). Daha küçük bir fotoğraf ya da logo kullan.`, uyarilar: [] });
      return null;
    }
    try {
      const yanit = await fetch('/api/gorsel/render', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: govde,
      });
      if (yanit.status === 422) {
        const { uyarilar } = (await yanit.json()) as { uyarilar: string[] };
        setDurum({ calisan: null, hata: null, uyarilar });
        return null;
      }
      if (!yanit.ok) {
        setDurum({ calisan: null, hata: await hataMesaji(yanit), uyarilar: [] });
        return null;
      }
      const ad = dosyaAdiniOku(yanit.headers.get('Content-Disposition'), `${sablonu}-${cikti}.png`);
      const icerik = new Uint8Array(await yanit.arrayBuffer());
      // YouTube kesimi olan şablonlar iki dosyayı tek zip'te döner (Instagram + YouTube).
      const dosyalar = (yanit.headers.get('Content-Type') ?? '').includes('zip')
        ? zipOku(icerik).map((z) => new File([z.veri.slice()], z.ad, { type: 'image/png' }))
        : [new File([icerik], ad, { type: 'image/png' })];
      setDurum({ calisan: null, hata: null, uyarilar: [] });
      return dosyalar;
    } catch {
      setDurum({ calisan: null, hata: 'Sunucuya ulaşılamadı, bağlantını kontrol et.', uyarilar: [] });
      return null;
    }
  }, [sablon]);

  /** Tek dosya: çiz ve indir (maç günü). */
  const indir = useCallback(async (cikti: GorselCikti, veri: GorselRenderIstek['veri'], digerSablon?: GorselSablon): Promise<boolean> => {
    const dosyalar = await ciz(cikti, veri, digerSablon);
    if (dosyalar) await hepsiniZipleIndir(dosyalar, dosyalar[0].name.replace(/(-instagram)?-\d+x\d+\.png$/, '.zip'));
    return Boolean(dosyalar);
  }, [ciz]);

  return { ...durum, ciz, indir };
}
