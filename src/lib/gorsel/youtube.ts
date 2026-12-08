/**
 * YouTube gönderisi (4:5): Instagram çıktısının (3:4, 1080×1440) ortadaki 4:5 alanı. Yeniden çizilmez;
 * aynı çizimden y = 45–1395 (1080 sayfada) arası kesilir → 1080×1350; HD'de y = 90–2790 → 2160×2700.
 * Şablonlar görünür her öğeyi bu alanın içinde ve kenara en az YT_KENAR uzakta tutar (window.CHECK).
 */

import { GORSEL_SAYFA_GENISLIGI } from '@/constants/gorsel';

/** 1080 sayfada kesim: üstten 45 px, 1350 px yükseklik. */
export const YT_ALAN = { ust: 45, yukseklik: 1350 } as const;
/** Kenar payı: HD çıktıda 40 px = 1080 sayfada 20 px (şablonlardaki YT_KENAR ile aynı). */
export const YT_KENAR = 20;

/** Teslim boyutuna göre kesim (px): HD'de iki katı. */
export function youtubeKesimi(genislik: number): { ust: number; yukseklik: number } {
  const k = genislik / GORSEL_SAYFA_GENISLIGI;
  return { ust: Math.round(YT_ALAN.ust * k), yukseklik: Math.round(YT_ALAN.yukseklik * k) };
}

/** PNG'den YouTube kesimi (sharp; sunucuda). Piksel değişmez, yalnız kesilir. */
export async function youtubeKes(png: Buffer, genislik: number): Promise<Buffer> {
  const { default: sharp } = await import('sharp');
  const { ust, yukseklik } = youtubeKesimi(genislik);
  return sharp(png).extract({ left: 0, top: ust, width: genislik, height: yukseklik }).withIccProfile('srgb').png({ compressionLevel: 9 }).toBuffer();
}
