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
import { macSonucuMetinleri, macSonucuVerisi, type BitenMac, type MacSonucuDuzeltme } from '@/lib/gorsel/mac-sonucu';
import type { GorselRenderIstek } from '@/lib/validations/gorsel';
import { indirt, useGorselIndir } from '@/hooks/use-gorsel-indir';
import { useTakimLogolari } from '@/hooks/use-takim-logolari';

export type { LogoYeri } from '@/hooks/use-takim-logolari';
import { gorselMacService } from '@/services/gorsel-mac.service';

/** Carousel sırası: 1 sonuç, 2 istatistik, 3 kapanış (sabit marka sayfası, ayrı şablon). */
export const MAC_SONUCU_SAYFALARI = ['sonuc', 'tablo', 'kapanis'] as const;
export type MacSonucuSayfa = (typeof MAC_SONUCU_SAYFALARI)[number];
export const MAC_SONUCU_SABLONU: Record<MacSonucuSayfa, GorselSablon> = { sonuc: 'mac-sonucu', tablo: 'mac-sonucu', kapanis: 'kapanis' };
export type MacSonucuSayfaVerisi = Record<MacSonucuSayfa, GorselRenderIstek['veri']>;

export interface KapakFoto { veri: string; ad: string; genislik: number; yukseklik: number }

function boyutOku(veri: string): Promise<{ genislik: number; yukseklik: number }> {
  return new Promise((coz) => {
    const im = new Image();
    im.onload = () => coz({ genislik: im.naturalWidth, yukseklik: im.naturalHeight });
    im.onerror = () => coz({ genislik: 0, yukseklik: 0 });
    im.src = veri;
  });
}

/** Sayfa başına şablon denetimi: uyarılar (dosya inmez) ve notlar (bilgi, indirme durmaz). */
type Denetim = { uyarilar: string[]; notlar: string[] };
const BOS_DENETIM: Denetim = { uyarilar: [], notlar: [] };

/** Telefon/tablet: dokunmatik ve paylaşım menüsü dosya alabiliyor (Web Share API). */
function dokunmatik(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
}

export function useMacSonucu(maclar: BitenMac[]) {
  const [seciliId, setSeciliId] = useState<string | null>(null);
  const [duzeltme, setDuzeltme] = useState<MacSonucuDuzeltme>({});
  const [foto, setFoto] = useState<KapakFoto | null>(null);
  const [fotoHatasi, setFotoHatasi] = useState<string | null>(null);
  const [odak, setOdak] = useState({ x: 0.5, y: 0.5 });
  const [denetim, setDenetim] = useState<Record<MacSonucuSayfa, Denetim>>({ sonuc: BOS_DENETIM, tablo: BOS_DENETIM, kapanis: BOS_DENETIM });
  const [ilerleme, setIlerleme] = useState<number | null>(null);
  const indirme = useGorselIndir('mac-sonucu');

  const mac = maclar.find((m) => m.id === seciliId) ?? null;
  const logo = useTakimLogolari(mac);
  const { logolar, yukleniyor: logoYukleniyor, hazirla: logolariHazirla } = logo;

  const sec = useCallback(async (id: string) => {
    const m = maclar.find((x) => x.id === id);
    if (!m) return;
    setSeciliId(id);
    setDuzeltme({});
    await logolariHazirla(m);
  }, [maclar, logolariHazirla]);

  const fotoSec = useCallback(async (dosya: File) => {
    setFotoHatasi(null);
    const s = await gorselMacService.fotoHazirla(dosya);
    if (!s.ok) { setFotoHatasi(s.hata); return; }
    setFoto({ veri: s.foto, ad: dosya.name, ...(await boyutOku(s.foto)) });
    setOdak({ x: 0.5, y: 0.5 });
  }, []);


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
    sonuc: (uyarilar: string[], notlar: string[]) => setDenetim((d) => ({ ...d, sonuc: { uyarilar, notlar } })),
    tablo: (uyarilar: string[], notlar: string[]) => setDenetim((d) => ({ ...d, tablo: { uyarilar, notlar } })),
    kapanis: (uyarilar: string[], notlar: string[]) => setDenetim((d) => ({ ...d, kapanis: { uyarilar, notlar } })),
  }), []);

  // Çizilen sayfalar, hangi veriyle çizildikleriyle birlikte: veri değişince eski dosyalar gösterilmez.
  // Karşılaştırma İÇERİKLE (imza): maç listesi arka planda yenilenince `hazir` aynı veriyle yeni nesne
  // oluyordu; nesne karşılaştırması hazır dosyaları atıyor, telefonda "inmiyor" görünüyordu (6 Ara 2026).
  const imza = useMemo(() => (hazir ? JSON.stringify([mac, foto?.ad, foto?.veri.length, odak, duzeltme, logolar.takim?.length, logolar.rakip?.length]) : null), [hazir, mac, foto, odak, duzeltme, logolar]);
  const [cizilen, setCizilen] = useState<{ imza: string; dosyalar: File[] } | null>(null);
  const dosyalar = cizilen && imza && cizilen.imza === imza ? cizilen.dosyalar : null;
  /** Telefonda kaydetme penceresi: çizim bitince (ya da hata olunca) kendiliğinden açılır, gözden kaçmaz. */
  const [pencereAcik, setPencereAcik] = useState(false);
  const pencereyiKapat = useCallback(() => setPencereAcik(false), []);
  const pencereyiAc = useCallback(() => setPencereAcik(true), []);

  const { ciz } = indirme;
  /**
   * Üç sayfa önce çizilir (biri bile teslim edilmezse hiçbiri verilmez). Bilgisayarda hemen sırayla iner;
   * telefonda tarayıcı dokunuştan sonra kendiliğinden başlayan 2. ve 3. indirmeyi engellediği için
   * dosyalar hazır tutulur ve "Hepsini kaydet" (paylaşım menüsü) ya da tek tek bağlantılarla kaydedilir.
   */
  const hepsiniIndir = useCallback(async () => {
    if (!hazir || !imza) return;
    setCizilen(null);
    setPencereAcik(false);
    const telefon = dokunmatik();
    const liste: File[] = [];
    for (const [i, s] of MAC_SONUCU_SAYFALARI.entries()) {
      setIlerleme(i + 1);
      const dosya = await ciz(GORSEL_MAC_SONUCU_CIKTI, hazir[s], MAC_SONUCU_SABLONU[s]);
      if (!dosya) { setIlerleme(null); if (telefon) setPencereAcik(true); return; }
      liste.push(dosya);
    }
    setIlerleme(null);
    setCizilen({ imza, dosyalar: liste });
    if (telefon) setPencereAcik(true);
    else liste.forEach((d, i) => setTimeout(() => indirt(d, d.name), i * 400));
  }, [hazir, imza, ciz]);

  return {
    mac, seciliId, sec, logoYukleniyor, logolar, logo,
    metinler: mac ? macSonucuMetinleri(mac) : null, duzeltme, setDuzeltme,
    // Kapanış logo ve fotoğraf beklemez: maç seçilince önizlemesi hemen görünür.
    kapanis: mac ? { takimlar: macSonucuMetinleri(mac, duzeltme).adlar } : null,
    foto, fotoHatasi, fotoSec, odak, setOdak,
    hazir, logoEksik, donusumHatalari: veriler && 'hatalar' in veriler ? veriler.hatalar : [],
    denetim: hazir ? MAC_SONUCU_SAYFALARI.flatMap((s) => denetim[s].uyarilar) : [],
    notlar: hazir ? [...new Set(MAC_SONUCU_SAYFALARI.flatMap((s) => denetim[s].notlar))] : [], onDenetim,
    ilerleme, sunucuUyarilari: indirme.uyarilar, sunucuHatasi: indirme.hata, hepsiniIndir, dosyalar, pencereAcik, pencereyiAc, pencereyiKapat,
  };
}
