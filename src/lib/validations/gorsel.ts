/**
 * Görsel Stüdyosu - Zod şemaları.
 * Aynı şema hem formda (istemci) hem /api/gorsel/render'da (sunucu) kullanılır.
 */

import { z } from 'zod';
import { GORSEL_LOGO_AZAMI_URL } from '@/constants/gorsel';

/** `gorsel/` köküne göre güvenli göreli yol: yalnızca küçük harf, rakam, - _ / ve bilinen uzantılar. */
export const gorselVarlikYoluSchema = z
  .string()
  .regex(/^(takimlar|ortak)\/[a-z0-9_\-/]+\.(png|svg|webp)$/, 'Geçersiz görsel yolu')
  .refine((v) => !v.includes('..') && !v.includes('//'), 'Geçersiz görsel yolu');

/** Formdan yüklenen logo: PNG, SVG ya da WebP data URL. */
export const gorselYuklenenLogoSchema = z
  .string()
  .max(GORSEL_LOGO_AZAMI_URL, 'Logo dosyası en fazla 2 MB olabilir')
  .regex(/^data:image\/(png|svg\+xml|webp);base64,[A-Za-z0-9+/=]+$/, 'Logo PNG, SVG ya da WebP olmalı');

export const gorselLogoSchema = z.union([gorselVarlikYoluSchema, gorselYuklenenLogoSchema]);

export const macGunuVeriSchema = z.object({
  format: z.enum(['post', 'hikaye']),
  turnuva: z.string().trim().min(1, 'Turnuva satırı boş olamaz').max(48, 'Turnuva satırı en fazla 48 karakter'),
  saat: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3])[.:][0-5]\d$/, 'Saat 19.00 biçiminde olmalı')
    .transform((v) => v.replace(':', '.')),
  /** KURAL: maçı Arhaval yayınlamıyorsa false; yayın satırı hiç konmaz. */
  yayin: z.boolean(),
  takim: z.object({
    ad: z.string().trim().min(1).max(40),
    logo: gorselLogoSchema,
    oyuncular: z
      .array(z.object({ nick: z.string().trim().min(1).max(16), foto: gorselVarlikYoluSchema }))
      .length(5, 'Kadroda 5 oyuncu olmalı'),
  }),
  rakip: z.object({
    ad: z.string().trim().min(1, 'Rakip adı boş olamaz').max(40),
    logo: gorselLogoSchema,
  }),
});

/** Maç sonucu kapak fotoğrafı: depodaki yol ya da yüklenen JPEG/PNG/WebP (en çok ~3 MB; istek gövdesi sınırı). */
export const gorselFotoSchema = z.union([
  gorselVarlikYoluSchema,
  z.string().max(4_200_000, 'Fotoğraf en fazla 3 MB olabilir')
    .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, 'Fotoğraf JPEG, PNG ya da WebP olmalı'),
]);

const istatistikOyuncuSchema = z.object({
  nick: z.string().trim().min(1).max(20),
  /** flag-icons kodu (gorsel/ortak/bayraklar/<ulke>.svg). */
  ulke: z.string().regex(/^[a-z]{2}(-[a-z]{2,4})?$/, 'Geçersiz bayrak kodu'),
  kd: z.string().regex(/^\d{1,3}-\d{1,3}$/),
  adr: z.string().regex(/^\d{1,3}\.\d$/),
  kast: z.string().regex(/^\d{1,3}\.\d%$/),
  swing: z.string().regex(/^[+-]\d{1,2}\.\d{2}%$|^0\.00%$/),
  rating: z.string().regex(/^\d\.\d{2}$/),
});

const istatistikTakimSchema = z.object({
  ad: z.string().trim().min(1).max(24),
  /** Renkli logo (beyaz kutuda). */
  logo: gorselLogoSchema,
  /**
   * Aynı takımın beyaz tek renk logosu, varsa. Şablon her yerleşimde zeminle kontrastı ölçer:
   * renkli 3:1 altındaysa ve beyaz daha iyiyse beyaz kullanılır (ör. FUT koyu şeritte).
   */
  logoBeyaz: gorselLogoSchema.optional(),
  /** Rating'e göre çoktan aza. */
  oyuncular: z.array(istatistikOyuncuSchema).length(5, 'Her takımda 5 oyuncu olmalı'),
});

export const macSonucuVeriSchema = z.object({
  /** 'sonuc' = 1. sayfa (fotoğraf + skor), 'tablo' = 2. sayfa (istatistik). */
  sayfa: z.enum(['sonuc', 'tablo']),
  turnuva: z.string().trim().min(1).max(40),
  asama: z.string().trim().min(1).max(40),
  turnuvaUzun: z.string().trim().min(1).max(48),
  skor: z.tuple([z.number().int().min(0).max(3), z.number().int().min(0).max(3)]),
  haritalar: z.array(z.object({
    ad: z.string().trim().min(1).max(16),
    skor: z.tuple([z.number().int().min(0).max(99), z.number().int().min(0).max(99)]),
  })).min(1).max(5),
  foto: gorselFotoSchema,
  odak: z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }).optional(),
  /** [Türk takımı, rakip]; logolar renkli (tablolar beyaz zeminde). */
  takimlar: z.tuple([istatistikTakimSchema, istatistikTakimSchema]),
  /** Sunucu ölçümünden gelen hiza düzeltmeleri (px). Panel göndermez. */
  hiza: z.record(z.string().max(24), z.tuple([z.number(), z.number()])).optional(),
});

/**
 * Kapanış sayfası: şablon veri okumaz. Takım adları yalnız dosya adında kullanılır (carousel'ın
 * diğer sayfalarıyla aynı adla insin diye); verilmezse dosya "Kapanis" adıyla iner.
 */
export const kapanisVeriSchema = z.object({
  takimlar: z.tuple([z.string().trim().min(1).max(24), z.string().trim().min(1).max(24)]).optional(),
});

/** Takıma kalıcı logo kaydı (/api/gorsel/takim-logo). Logo formdan yüklenenle aynı kurallar. */
export const takimLogoKayitSchema = z.object({
  ad: z.string().trim().min(1, 'Takım adı boş olamaz').max(40),
  logo: gorselYuklenenLogoSchema,
  /** Tarayıcının ölçtüğü boyut; yalnız bilgi (sunucu görsel işlemez, sharp bu uca paketlenmiyor). */
  genislik: z.number().int().min(1).max(20000).optional(),
  yukseklik: z.number().int().min(1).max(20000).optional(),
});
export const takimLogoAdlariSchema = z.array(z.string().trim().min(1).max(40)).min(1).max(2);

/** Haber postu: başlık, açıklama, haberin kendi fotoğrafı ve kırpma odağı. */
export const haberVeriSchema = z.object({
  baslik: z.string().trim().min(1, 'Başlık boş olamaz').max(48, 'Başlık en fazla 48 karakter'),
  aciklama: z.string().trim().min(1, 'Açıklama boş olamaz').max(120, 'Açıklama en fazla 120 karakter'),
  foto: gorselFotoSchema,
  odak: z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }),
});

/**
 * Karne: X Masası "Özel içerik" serisinin görseli. Sayıları `src/lib/x-series.ts` hesaplar;
 * şablon yalnız dizer.
 */
export const karneVeriSchema = z.object({
  tur: z.enum(['oyuncu', 'takim', 'liste']),
  ust: z.string().trim().min(1).max(24),
  baslik: z.string().trim().min(1).max(24),
  alt: z.string().trim().min(1).max(48),
  one: z.object({ deger: z.string().trim().min(1).max(8), etiket: z.string().trim().min(1).max(48) }).optional(),
  kutular: z.array(z.object({ etiket: z.string().trim().min(1).max(40), deger: z.string().trim().min(1).max(12) })).max(3),
  satirlar: z.array(z.object({ ad: z.string().trim().min(1).max(20), alt: z.string().trim().min(1).max(64), deger: z.string().trim().min(1).max(8) })).max(5),
}).refine((v) => (v.tur === 'liste' ? v.satirlar.length > 0 : Boolean(v.one)), 'Karnede sayı yok');

export const gorselRenderIstekSchema = z.discriminatedUnion('sablon', [
  z.object({ sablon: z.literal('mac-gunu'), cikti: z.enum(['post', 'post-hd', 'hikaye']), veri: macGunuVeriSchema }),
  z.object({ sablon: z.literal('mac-sonucu'), cikti: z.enum(['post', 'post-hd']), veri: macSonucuVeriSchema }),
  z.object({ sablon: z.literal('kapanis'), cikti: z.enum(['post', 'post-hd']), veri: kapanisVeriSchema }),
  z.object({ sablon: z.literal('haber'), cikti: z.enum(['post']), veri: haberVeriSchema }),
  z.object({ sablon: z.literal('karne'), cikti: z.enum(['post']), veri: karneVeriSchema }),
]);

export type KarneVeri = z.infer<typeof karneVeriSchema>;
export type HaberVeri = z.infer<typeof haberVeriSchema>;

export type MacGunuVeri = z.infer<typeof macGunuVeriSchema>;
export type MacSonucuVeri = z.infer<typeof macSonucuVeriSchema>;
export type KapanisVeri = z.infer<typeof kapanisVeriSchema>;
export type GorselRenderIstek = z.infer<typeof gorselRenderIstekSchema>;
