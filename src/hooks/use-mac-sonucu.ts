'use client';

/**
 * Görsel Stüdyosu → Maç sonucu sekmesinin durumu: maç seçimi, iki logonun indirilmesi,
 * kapak fotoğrafı + odak, elle düzeltmeler, sayfaların verisi ve sırayla indirilmesi (1/n).
 * Veri dönüşümü lib/gorsel/mac-sonucu.ts'te; bu hook yalnız akışı tutar.
 *
 * Elle düzeltmeler (yazılar, logo) YALNIZ bu postu etkiler; arhaval.com'a hiçbir şey yazılmaz.
 * Maç değişince düzeltmeler sıfırlanır.
 */

import { useCallback, useMemo, useState } from 'react';
import { GORSEL_MAC_SONUCU_CIKTI, type GorselSablon } from '@/constants/gorsel';
import {
  macSonucuMetinleri, macSonucuVerisi, rakipLogoKaynagi, takimLogoKaynagi,
  type BitenMac, type LogoKaynagi, type MacSonucuDuzeltme,
} from '@/lib/gorsel/mac-sonucu';
import type { GorselRenderIstek } from '@/lib/validations/gorsel';
import { useGorselIndir } from '@/hooks/use-gorsel-indir';
import { gorselMacService } from '@/services/gorsel-mac.service';

/** Carousel sırası: 1 sonuç, 2 istatistik, 3 kapanış (sabit marka sayfası, ayrı şablon). */
export const MAC_SONUCU_SAYFALARI = ['sonuc', 'tablo', 'kapanis'] as const;
export type MacSonucuSayfa = (typeof MAC_SONUCU_SAYFALARI)[number];
export const MAC_SONUCU_SABLONU: Record<MacSonucuSayfa, GorselSablon> = { sonuc: 'mac-sonucu', tablo: 'mac-sonucu', kapanis: 'kapanis' };
export type MacSonucuSayfaVerisi = Record<MacSonucuSayfa, GorselRenderIstek['veri']>;
export type LogoYeri = 'takim' | 'rakip';

export interface KapakFoto { veri: string; ad: string; genislik: number; yukseklik: number }
type Logolar = Record<LogoYeri, string | null>;
const BOS: Logolar = { takim: null, rakip: null };

/** Depodaki yol olduğu gibi gider; arhaval.com adresi tarayıcıda indirilir. */
async function logoHazirla(kaynak: LogoKaynagi): Promise<string | null> {
  if (!kaynak) return null;
  return kaynak.tur === 'varlik' ? kaynak.yol : gorselMacService.rakipLogosu(kaynak.adres);
}

function boyutOku(veri: string): Promise<{ genislik: number; yukseklik: number }> {
  return new Promise((coz) => {
    const im = new Image();
    im.onload = () => coz({ genislik: im.naturalWidth, yukseklik: im.naturalHeight });
    im.onerror = () => coz({ genislik: 0, yukseklik: 0 });
    im.src = veri;
  });
}

export function useMacSonucu(maclar: BitenMac[]) {
  const [seciliId, setSeciliId] = useState<string | null>(null);
  const [indirilen, setIndirilen] = useState<Logolar>(BOS);
  const [logoYukleniyor, setLogoYukleniyor] = useState(false);
  const [elleLogo, setElleLogo] = useState<Logolar>(BOS);
  const [duzeltme, setDuzeltme] = useState<MacSonucuDuzeltme>({});
  const [foto, setFoto] = useState<KapakFoto | null>(null);
  const [fotoHatasi, setFotoHatasi] = useState<string | null>(null);
  const [odak, setOdak] = useState({ x: 0.5, y: 0.5 });
  const [denetim, setDenetim] = useState<Record<MacSonucuSayfa, string[]>>({ sonuc: [], tablo: [], kapanis: [] });
  const [ilerleme, setIlerleme] = useState<number | null>(null);
  const indirme = useGorselIndir('mac-sonucu');

  const mac = maclar.find((m) => m.id === seciliId) ?? null;
  const logolar = useMemo<Logolar>(() => ({ takim: elleLogo.takim ?? indirilen.takim, rakip: elleLogo.rakip ?? indirilen.rakip }), [elleLogo, indirilen]);

  const sec = useCallback(async (id: string) => {
    const m = maclar.find((x) => x.id === id);
    if (!m) return;
    setSeciliId(id);
    setElleLogo(BOS);
    setDuzeltme({});
    setIndirilen(BOS);
    setLogoYukleniyor(true);
    const [takim, rakip] = await Promise.all([logoHazirla(takimLogoKaynagi(m)), logoHazirla(rakipLogoKaynagi(m))]);
    setIndirilen({ takim, rakip });
    setLogoYukleniyor(false);
  }, [maclar]);

  const fotoSec = useCallback(async (dosya: File) => {
    setFotoHatasi(null);
    const s = await gorselMacService.fotoHazirla(dosya);
    if (!s.ok) { setFotoHatasi(s.hata); return; }
    setFoto({ veri: s.foto, ad: dosya.name, ...(await boyutOku(s.foto)) });
    setOdak({ x: 0.5, y: 0.5 });
  }, []);

  const logoYukle = useCallback((yer: LogoYeri, veri: string | null) => setElleLogo((l) => ({ ...l, [yer]: veri })), []);

  /** Logosu olmayan takımlar (o post için panelden yüklenir). */
  const logoEksik = mac && !logoYukleniyor
    ? (['takim', 'rakip'] as const).filter((y) => !logolar[y]).map((y) => macSonucuMetinleri(mac).adlar[y === 'takim' ? 0 : 1])
    : [];

  /** Dönüşüm hataları (ham) ya da sayfaların verisi. */
  const veriler = useMemo((): { hatalar: string[] } | MacSonucuSayfaVerisi | null => {
    const { takim, rakip } = logolar;
    if (!mac || !foto || logoYukleniyor || !takim || !rakip) return null;
    const d = (['sonuc', 'tablo'] as const).map((s) => macSonucuVerisi(mac, foto.veri, { takim, rakip }, s, odak, duzeltme));
    // Kapanış sabit sayfa; takım adları yalnız dosya adı için (diğer sayfalarla aynı adla insin).
    if (d[0].ok && d[1].ok) return { sonuc: d[0].veri, tablo: d[1].veri, kapanis: { takimlar: [d[0].veri.takimlar[0].ad, d[0].veri.takimlar[1].ad] } };
    return { hatalar: [...new Set(d.flatMap((x) => (x.ok ? [] : x.hatalar)))] };
  }, [mac, foto, logoYukleniyor, logolar, odak, duzeltme]);
  const hazir = veriler && 'sonuc' in veriler ? veriler : null;

  const onDenetim = useMemo(() => ({
    sonuc: (u: string[]) => setDenetim((d) => ({ ...d, sonuc: u })),
    tablo: (u: string[]) => setDenetim((d) => ({ ...d, tablo: u })),
    kapanis: (u: string[]) => setDenetim((d) => ({ ...d, kapanis: u })),
  }), []);

  const { indir } = indirme;
  const hepsiniIndir = useCallback(async () => {
    if (!hazir) return;
    for (const [i, s] of MAC_SONUCU_SAYFALARI.entries()) {
      setIlerleme(i + 1);
      if (!(await indir(GORSEL_MAC_SONUCU_CIKTI, hazir[s], MAC_SONUCU_SABLONU[s]))) break;
    }
    setIlerleme(null);
  }, [hazir, indir]);

  return {
    mac, seciliId, sec, logoYukleniyor, logolar, elleLogo, logoYukle,
    metinler: mac ? macSonucuMetinleri(mac) : null, duzeltme, setDuzeltme,
    foto, fotoHatasi, fotoSec, odak, setOdak,
    hazir, logoEksik, donusumHatalari: veriler && 'hatalar' in veriler ? veriler.hatalar : [],
    denetim: hazir ? [...denetim.sonuc, ...denetim.tablo, ...denetim.kapanis] : [], onDenetim,
    ilerleme, sunucuUyarilari: indirme.uyarilar, sunucuHatasi: indirme.hata, hepsiniIndir,
  };
}
