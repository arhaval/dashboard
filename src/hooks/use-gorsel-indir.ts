'use client';

/**
 * Görsel Stüdyosu: sunucuda çizdirip PNG'yi indirir.
 * Şablon denetimi uyarı verirse (422) dosya inmez, uyarılar döner.
 */

import { useCallback, useState } from 'react';
import type { GorselCikti, GorselSablon } from '@/constants/gorsel';
import type { GorselRenderIstek } from '@/lib/validations/gorsel';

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

function indirt(blob: Blob, ad: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = ad;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Vercel istek gövdesi sınırı 4.5 MB; JSON'un kendisi için pay bırakılır. */
const ISTEK_AZAMI = 4_300_000;

export function useGorselIndir(sablon: GorselSablon) {
  const [durum, setDurum] = useState<IndirDurumu>({ calisan: null, hata: null, uyarilar: [] });

  /** `digerSablon`: carousel'da aynı düğmeyle başka şablonun sayfası da iner (ör. kapanış). */
  const indir = useCallback(async (cikti: GorselCikti, veri: GorselRenderIstek['veri'], digerSablon?: GorselSablon): Promise<boolean> => {
    const sablonu = digerSablon ?? sablon;
    setDurum({ calisan: cikti, hata: null, uyarilar: [] });
    const govde = JSON.stringify({ sablon: sablonu, cikti, veri });
    // Vercel fonksiyonu 4.5 MB'tan büyük gövdeyi 413 ile reddeder; önceden, anlaşılır cümleyle durdur.
    if (govde.length > ISTEK_AZAMI) {
      setDurum({ calisan: null, hata: `Gönderilecek veri çok büyük (${(govde.length / 1048576).toFixed(1)} MB). Daha küçük bir fotoğraf ya da logo kullan.`, uyarilar: [] });
      return false;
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
        return false;
      }
      if (!yanit.ok) {
        setDurum({ calisan: null, hata: await hataMesaji(yanit), uyarilar: [] });
        return false;
      }
      indirt(await yanit.blob(), dosyaAdiniOku(yanit.headers.get('Content-Disposition'), `${sablonu}-${cikti}.png`));
      setDurum({ calisan: null, hata: null, uyarilar: [] });
      return true;
    } catch {
      setDurum({ calisan: null, hata: 'Sunucuya ulaşılamadı, bağlantını kontrol et.', uyarilar: [] });
      return false;
    }
  }, [sablon]);

  return { ...durum, indir };
}
