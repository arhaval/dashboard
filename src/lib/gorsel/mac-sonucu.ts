/**
 * arhaval.com biten maç listesi → "Maç sonucu + istatistik" carousel verisi.
 *
 * Saf fonksiyonlar: uç verisinin doğrulanması, takım eşleştirme, sayı biçimleri (HLTV yazımı),
 * turnuva satırı. Ağ ve logo indirme servis katmanında (services/gorsel-mac.service.ts, tarayıcıda).
 * Uç: tahmin reposu, src/app/api/gorsel/biten-maclar.
 */

import { z } from 'zod';
import { GORSEL_TAKIMLAR } from '@/constants/gorsel';
import { macSonucuVeriSchema, type MacSonucuVeri } from '@/lib/validations/gorsel';
import { eslesenTakim, turnuvaAdi, turnuvaSatiri } from './arhaval-mac';

const oyuncuSchema = z.object({
  nick: z.string(),
  ulke: z.string().nullable(),
  k: z.number().int(),
  d: z.number().int(),
  adr: z.number().nullable(),
  kast: z.number().nullable(),
  swing: z.number().nullable(),
  rating: z.number().nullable(),
});

export const bitenMacSchema = z.object({
  id: z.string(),
  hltvMacId: z.string(),
  baslangic: z.string().nullable(),
  bitis: z.string().nullable(),
  turnuva: z.string().nullable(),
  asama: z.string().nullable(),
  asamaHam: z.string().nullable(),
  bo: z.number().nullable(),
  skor: z.tuple([z.number().nullable(), z.number().nullable()]),
  kazananBiz: z.boolean().nullable(),
  haritalar: z.array(z.object({ ad: z.string(), skor: z.tuple([z.number(), z.number()]), kazananBiz: z.boolean().nullable() })),
  takimlar: z.tuple([
    z.object({ ad: z.string(), slug: z.string().nullable(), oyuncular: z.array(oyuncuSchema) }),
    z.object({ ad: z.string(), logoUrl: z.string().nullable(), logoTersCevir: z.boolean().optional(), oyuncular: z.array(oyuncuSchema) }),
  ]),
  hazir: z.boolean(),
  eksikler: z.array(z.string()),
});
export const bitenMacListesiSchema = z.object({ maclar: z.array(bitenMacSchema) });
export type BitenMac = z.infer<typeof bitenMacSchema>;
type Oyuncu = z.infer<typeof oyuncuSchema>;

/** HLTV yazımı: ADR 1 ondalık, KAST "87.1%", swing işaretli 2 ondalık, rating 2 ondalık. */
export const bicim = {
  kd: (o: Oyuncu) => `${o.k}-${o.d}`,
  adr: (v: number) => v.toFixed(1),
  kast: (v: number) => `${v.toFixed(1)}%`,
  swing: (v: number) => (Math.abs(v) < 0.005 ? '0.00%' : `${v > 0 ? '+' : '-'}${Math.abs(v).toFixed(2)}%`),
  rating: (v: number) => v.toFixed(2),
};

export interface BitenMacOzeti {
  id: string;
  baslik: string;
  skor: string;
  bitis: string | null;
  turnuvaSatiri: string;
  /** Bunlar varken post hazırlanamaz. */
  engeller: string[];
}

export function bitenMacOzeti(mac: BitenMac): BitenMacOzeti {
  const engeller = [...mac.eksikler];
  const takimKey = eslesenTakim(mac.takimlar[0].ad, mac.takimlar[0].slug);
  if (!takimKey || !GORSEL_TAKIMLAR[takimKey].logoRenk) engeller.push(`${mac.takimlar[0].ad} renkli logosu sistemde yok`);
  if (!mac.takimlar[1].logoUrl) engeller.push(`${mac.takimlar[1].ad} logosu yok`);
  return {
    id: mac.id,
    baslik: `${mac.takimlar[0].ad} – ${mac.takimlar[1].ad}`,
    skor: `${mac.skor[0] ?? '?'}-${mac.skor[1] ?? '?'}`,
    bitis: mac.bitis ?? mac.baslangic,
    turnuvaSatiri: turnuvaSatiri(mac.turnuva, mac.asama),
    engeller,
  };
}

export type MacSonucuDonusum = { ok: true; veri: MacSonucuVeri } | { ok: false; hatalar: string[] };

/**
 * Maç + kapak fotoğrafı + rakip logosu (tarayıcıda indirilmiş data URL) → şablon verisi.
 * `sayfa` dışındaki her şey iki sayfada aynıdır.
 */
export function macSonucuVerisi(
  mac: BitenMac, foto: string, rakipLogo: string, sayfa: 'sonuc' | 'tablo',
  /** Fotoğrafın kırpma odağı (0–1); filigranı ya da yüzü kadrajda tutmak için. Varsayılan orta. */
  odak: { x: number; y: number } = { x: 0.5, y: 0.5 },
): MacSonucuDonusum {
  const takimKey = eslesenTakim(mac.takimlar[0].ad, mac.takimlar[0].slug);
  const bizimLogo = takimKey ? GORSEL_TAKIMLAR[takimKey].logoRenk : undefined;
  const oyuncular = (liste: Oyuncu[]) => liste.map((o) => ({
    nick: o.nick,
    ulke: (o.ulke ?? '').toLowerCase(),
    kd: bicim.kd(o),
    adr: o.adr == null ? '' : bicim.adr(o.adr),
    kast: o.kast == null ? '' : bicim.kast(o.kast),
    swing: o.swing == null ? '' : bicim.swing(o.swing),
    rating: o.rating == null ? '' : bicim.rating(o.rating),
  }));
  const bo = mac.bo ? `BO${mac.bo}` : '';
  const asama = (turnuvaSatiri(null, mac.asama) || '').trim();
  const sonuc = macSonucuVeriSchema.safeParse({
    sayfa,
    turnuva: turnuvaAdi(mac.turnuva),
    asama: [asama, bo].filter(Boolean).join(' · '),
    turnuvaUzun: turnuvaAdi(mac.turnuva),
    skor: mac.skor,
    haritalar: mac.haritalar.map((h) => ({ ad: h.ad.toLocaleUpperCase('en-US'), skor: h.skor })),
    foto,
    odak,
    takimlar: [
      // Takım adları yabancı özel isim: İngilizce büyük harf (noktasız I).
      { ad: (GORSEL_TAKIMLAR[takimKey ?? '']?.ad ?? mac.takimlar[0].ad).toLocaleUpperCase('en-US'), logo: bizimLogo ?? '', oyuncular: oyuncular(mac.takimlar[0].oyuncular) },
      { ad: mac.takimlar[1].ad.toLocaleUpperCase('en-US'), logo: rakipLogo, oyuncular: oyuncular(mac.takimlar[1].oyuncular) },
    ],
  });
  if (sonuc.success) return { ok: true, veri: sonuc.data };
  return { ok: false, hatalar: [...new Set(sonuc.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`))] };
}
