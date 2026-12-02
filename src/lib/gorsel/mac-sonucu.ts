/**
 * arhaval.com biten maç listesi → "Maç sonucu + istatistik" carousel verisi.
 *
 * Saf fonksiyonlar: uç verisinin doğrulanması, takım eşleştirme, sayı biçimleri (HLTV yazımı),
 * turnuva satırı. Ağ ve logo indirme servis katmanında (services/gorsel-mac.service.ts, tarayıcıda).
 * Uç: tahmin reposu, src/app/api/gorsel/biten-maclar.
 */

import { z } from 'zod';
import { GORSEL_RAKIPLER, GORSEL_TAKIMLAR } from '@/constants/gorsel';
import { macSonucuVeriSchema, type MacSonucuVeri } from '@/lib/validations/gorsel';
import { eslesenRakip, eslesenTakim, turnuvaAdi, turnuvaSatiri } from './arhaval-mac';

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
  // İki takımın logosu da arhaval.com'dan gelir (renkli; şablonda beyaz kutuya oturur).
  // logoTersCevir: logo koyu tonlu, sitede beyaza çevriliyor; beyaz kutuda olduğu gibi kullanılır.
  takimlar: z.tuple([
    z.object({
      ad: z.string(), slug: z.string().nullable(),
      logoUrl: z.string().nullable().optional(), logoTersCevir: z.boolean().optional(), renk: z.string().nullable().optional(),
      oyuncular: z.array(oyuncuSchema),
    }),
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

/**
 * Bir takımın logosu nereden gelir. Önce depodaki renkli logo (`logoRenk`, ör. EF'in yüksek
 * çözünürlüklü dosyası), yoksa arhaval.com'un logosu (tarayıcıda indirilir). İkisi de yoksa null.
 */
export type LogoKaynagi = { tur: 'varlik'; yol: string } | { tur: 'url'; adres: string } | null;

export function takimLogoKaynagi(mac: BitenMac): LogoKaynagi {
  const takimKey = eslesenTakim(mac.takimlar[0].ad, mac.takimlar[0].slug);
  const renkli = takimKey ? GORSEL_TAKIMLAR[takimKey].logoRenk : undefined;
  if (renkli) return { tur: 'varlik', yol: renkli };
  return mac.takimlar[0].logoUrl ? { tur: 'url', adres: mac.takimlar[0].logoUrl } : null;
}

export function rakipLogoKaynagi(mac: BitenMac): LogoKaynagi {
  return mac.takimlar[1].logoUrl ? { tur: 'url', adres: mac.takimlar[1].logoUrl } : null;
}

export interface BitenMacOzeti {
  id: string;
  baslik: string;
  takimAd: string;
  rakipAd: string;
  takimLogo: LogoKaynagi;
  rakipLogo: LogoKaynagi;
  skor: string;
  kazandik: boolean | null;
  bitis: string | null;
  turnuvaSatiri: string;
  /** Bunlar varken post hazırlanamaz (ham, teknik). Logo eksikliği burada değil: panelde yüklenir. */
  engeller: string[];
  /** Kilitliyse sebebi, ekibin anlayacağı TEK cümle; değilse null. */
  kilit: string | null;
}

/** tahmin biten-maclar ucuyla aynı metin: oyuncu tablosu seri toplamı değilse post kilitli. */
export const SERI_EKSIK = 'istatistik seri toplamı değil (tek harita?)';
/** KAST × R / 100 tam sayıya bu kadar yakın olmalı (KAST 0.1 yuvarlamasıyla R ≤ 90'da hata < 0.05). */
const KAST_TOLERANS = 0.06;

/**
 * Veri kilidi (uçtaki kontrolün panel tarafı; tek başına da yeterli): harita sayısı seri skoru toplamına
 * eşit, her takımda 5 oyuncu, oynanan haritaların raunt toplamı R için her oyuncunun KAST × R / 100
 * değeri tam sayıya yakın. Tutmuyorsa tablo tek haritanın istatistiğidir; post üretilmez.
 */
export function veriEngelleri(mac: BitenMac): string[] {
  const e: string[] = [];
  const [a, b] = mac.skor;
  if (a == null || b == null || a + b !== mac.haritalar.length) e.push('harita sayısı seri skoruyla tutmuyor');
  for (const t of mac.takimlar) if (t.oyuncular.length !== 5) e.push(`${t.ad}: 5 oyuncu yok`);
  const R = mac.haritalar.reduce((t, h) => t + h.skor[0] + h.skor[1], 0);
  const kastlar = mac.takimlar.flatMap((t) => t.oyuncular.map((o) => o.kast));
  if (R > 0 && kastlar.some((k) => k != null && Math.abs((k * R) / 100 - Math.round((k * R) / 100)) > KAST_TOLERANS)) e.push(SERI_EKSIK);
  return e;
}

/** Uçtan gelen eksik listesini tek, sade bir cümleye çevirir. Sıra önemli: en temel eksik önce. */
export function kilitCumlesi(engeller: string[]): string | null {
  if (engeller.length === 0) return null;
  const geciyor = (d: RegExp) => engeller.some((e) => d.test(e));
  if (geciyor(/seri toplamı değil/)) return "İstatistik yalnız bir haritanın; HLTV seri toplamını verince açılır.";
  if (geciyor(/seri skoru yok|harita skorları yok|harita sayısı/)) return 'Skor bilgisi eksik; HLTV güncelleyince açılır.';
  if (geciyor(/oyuncu istatistiği|ADR|KAST|rating|swing/i)) return "İstatistikler HLTV'den henüz tam gelmedi; birazdan açılır.";
  if (geciyor(/bayrağı yok/)) return 'Bazı oyuncuların ülke bilgisi eksik.';
  return 'Maç verisi eksik; HLTV güncelleyince açılır.';
}

export function bitenMacOzeti(mac: BitenMac): BitenMacOzeti {
  const takimLogo = takimLogoKaynagi(mac), rakipLogo = rakipLogoKaynagi(mac);
  // Logo eksikliği maçı kilitlemez: panelde o post için logo yüklenebilir (bkz. MacSonucuDuzeltme).
  const engeller = [...new Set([...mac.eksikler, ...veriEngelleri(mac)])];
  return {
    id: mac.id,
    baslik: `${mac.takimlar[0].ad} – ${mac.takimlar[1].ad}`,
    takimAd: mac.takimlar[0].ad,
    rakipAd: mac.takimlar[1].ad,
    takimLogo,
    rakipLogo,
    skor: `${mac.skor[0] ?? '?'}-${mac.skor[1] ?? '?'}`,
    kazandik: mac.kazananBiz,
    bitis: mac.bitis ?? mac.baslangic,
    turnuvaSatiri: turnuvaSatiri(mac.turnuva, mac.asama),
    engeller,
    kilit: kilitCumlesi(engeller),
  };
}

/**
 * İki takımın depodaki beyaz tek renk logosu (varsa). Şablon zemine göre renkli ile beyaz arasında
 * kontrastı ölçerek seçer (gorsel/sablonlar/mac-sonucu.html, logoSec); takım bazında elle ayar yok.
 */
export function beyazLogo(mac: BitenMac): { takim?: string; rakip?: string } {
  const t = eslesenTakim(mac.takimlar[0].ad, mac.takimlar[0].slug), r = eslesenRakip(mac.takimlar[1].ad);
  return { takim: t ? GORSEL_TAKIMLAR[t].logo : undefined, rakip: r ? GORSEL_RAKIPLER[r].logo : undefined };
}

export type MacSonucuDonusum = { ok: true; veri: MacSonucuVeri } | { ok: false; hatalar: string[] };

/** Şablona giden iki logo: depodaki yol ya da tarayıcıda indirilmiş data URL. */
export interface MacSonucuLogolari { takim: string; rakip: string }

/** Postta yazan, ekibin elle düzeltebildiği metinler. */
export interface MacSonucuMetinleri { turnuva: string; asama: string; adlar: [string, string] }

/**
 * Elle düzeltme: YALNIZ bu postu etkiler, arhaval.com'daki veriye yazılmaz. Boş alan = veriden gelen.
 * Yazım kuralı düzeltmeye de uygulanır (turnuva ve takım adı İngilizce büyük harf, SINGAPUR yazımı;
 * aşama Türkçe büyük harf, Swiss/Play-in noktasız).
 */
export type MacSonucuDuzeltme = Partial<{ turnuva: string; asama: string; adlar: [string, string] }>;

/** Veriden gelen metinler, kurala göre yazılmış. Panel düzeltme alanlarında bunları gösterir. */
export function macSonucuMetinleri(mac: BitenMac, d: MacSonucuDuzeltme = {}): MacSonucuMetinleri {
  const takimKey = eslesenTakim(mac.takimlar[0].ad, mac.takimlar[0].slug);
  const bo = mac.bo ? `BO${mac.bo}` : '';
  const asama = d.asama?.trim() ? turnuvaSatiri(null, d.asama) : [turnuvaSatiri(null, mac.asama).trim(), bo].filter(Boolean).join(' · ');
  const ad = (elle: string | undefined, veri: string) => (elle?.trim() || veri).trim().toLocaleUpperCase('en-US');
  return {
    turnuva: turnuvaAdi(d.turnuva?.trim() || mac.turnuva),
    asama,
    // Takım adları yabancı özel isim: İngilizce büyük harf (noktasız I).
    adlar: [ad(d.adlar?.[0], GORSEL_TAKIMLAR[takimKey ?? '']?.ad ?? mac.takimlar[0].ad), ad(d.adlar?.[1], mac.takimlar[1].ad)],
  };
}

/**
 * Maç + kapak fotoğrafı + iki logo → şablon verisi. `sayfa` dışındaki her şey iki sayfada aynıdır.
 */
export function macSonucuVerisi(
  mac: BitenMac, foto: string, logolar: MacSonucuLogolari, sayfa: 'sonuc' | 'tablo',
  /** Fotoğrafın kırpma odağı (0–1); filigranı ya da yüzü kadrajda tutmak için. Varsayılan orta. */
  odak: { x: number; y: number } = { x: 0.5, y: 0.5 },
  duzeltme: MacSonucuDuzeltme = {},
): MacSonucuDonusum {
  // Veri kilidi: tutarsız veriyle post üretilmez (panel kartı da kilitli; bu ikinci kapı).
  const engel = veriEngelleri(mac);
  if (engel.length) return { ok: false, hatalar: engel };
  const metin = macSonucuMetinleri(mac, duzeltme);
  const oyuncular = (liste: Oyuncu[]) => liste.map((o) => ({
    nick: o.nick,
    ulke: (o.ulke ?? '').toLowerCase(),
    kd: bicim.kd(o),
    adr: o.adr == null ? '' : bicim.adr(o.adr),
    kast: o.kast == null ? '' : bicim.kast(o.kast),
    swing: o.swing == null ? '' : bicim.swing(o.swing),
    rating: o.rating == null ? '' : bicim.rating(o.rating),
  }));
  const sonuc = macSonucuVeriSchema.safeParse({
    sayfa,
    turnuva: metin.turnuva,
    asama: metin.asama,
    turnuvaUzun: metin.turnuva,
    skor: mac.skor,
    haritalar: mac.haritalar.map((h) => ({ ad: h.ad.toLocaleUpperCase('en-US'), skor: h.skor })),
    foto,
    odak,
    takimlar: [
      { ad: metin.adlar[0], logo: logolar.takim, logoBeyaz: beyazLogo(mac).takim, oyuncular: oyuncular(mac.takimlar[0].oyuncular) },
      { ad: metin.adlar[1], logo: logolar.rakip, logoBeyaz: beyazLogo(mac).rakip, oyuncular: oyuncular(mac.takimlar[1].oyuncular) },
    ],
  });
  if (sonuc.success) return { ok: true, veri: sonuc.data };
  return { ok: false, hatalar: [...new Set(sonuc.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`))] };
}
