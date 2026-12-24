/**
 * Görsel Stüdyosu ↔ arhaval.com maç verisi. TARAYICIDA çalışır.
 *
 * Ekip panelde yaklaşan maçları görür, paylaşacağı maçı SEÇER; seçilen maçın
 * formu bu servisle dolar (rakip, logo, Türkiye saati, turnuva satırı, yayın).
 * Her maç paylaşılmaz; seçim ekipte.
 *
 * Neden tarayıcı: arhaval.com'un Vercel Firewall'u (bot koruması) panelin
 * sunucusundan gelen isteği 429 ile kesiyor; tarayıcı isteği geçiyor. Uç CORS'a
 * açık (veri /fikstur'da zaten herkese açık). Dosyayı yine sunucu çizer ve
 * /api/gorsel/render bütün veriyi şemayla yeniden doğrular.
 */

import { seriesMatchListSchema, type SeriesMatch } from '@/lib/x-series';
import {
  GORSEL_ARHAVAL_COM_URL,
  GORSEL_BITEN_MAC_SAAT,
  GORSEL_LOGO_AZAMI_BAYT,
  GORSEL_LOGO_AZAMI_URL,
  GORSEL_LOGO_KAYNAKLARI,
  GORSEL_MAC_PENCERESI_SAAT,
} from '@/constants/gorsel';
import { arhavalMacListesiSchema, macFormu, macOzeti, type ArhavalMac } from '@/lib/gorsel/arhaval-mac';
import type { MacGunuForm } from '@/lib/gorsel/mac-gunu';
import { bitenMacListesiSchema, type BitenMac } from '@/lib/gorsel/mac-sonucu';

const ZAMAN_ASIMI_MS = 10_000;
const DOGRUDAN_TUR = ['image/png', 'image/svg+xml', 'image/webp'];
const FOTO_TURLERI = ['image/jpeg', 'image/png', 'image/webp'];
/**
 * İstek gövdesi bütçesi: Vercel fonksiyonu en çok 4.5 MB gövde kabul eder (aşınca 413; yerelde sınır
 * yok, bu yüzden yalnız önizlemede/canlıda görünüyordu, 2 Ara 2026). Her sayfa isteğinde fotoğraf +
 * iki logo gider: fotoğraf ≤ 2 MB, logo ≤ ~1 MB (1600 px'e sınırlı) data URL.
 */
const FOTO_DOGRUDAN_BAYT = 1_400_000;
/** HD maç sonucu fotoğraf alanı (1080×858, 2 kat): küçültme bunun altına inmez. */
const FOTO_EN_AZ = { w: 2160, h: 1716 };
const FOTO_AZAMI_URL = 2_000_000;
const FOTO_KALITELER = [0.92, 0.88, 0.84, 0.8];
/** Yüklenen raster logonun uzun kenarı; HD'nin ihtiyacı en çok ~760 px, pay bol. Büyütülmez. */
const LOGO_UZUN_KENAR = 1600;

export type GorselMacFormSonucu =
  | { ok: true; form: MacGunuForm; notlar: string[] }
  | { ok: false; hata: string };

/** Logo adresi izinli bir kaynaktan mı (yalnız https, yalnız arhaval.com'un logo kaynakları). */
export function logoKaynagiGecerli(adres: string): boolean {
  try {
    const url = new URL(adres);
    return url.protocol === 'https:' && GORSEL_LOGO_KAYNAKLARI.some((d) => d.test(url.hostname));
  } catch {
    return false;
  }
}

function dataUrlOku(blob: Blob): Promise<string> {
  return new Promise((coz, reddet) => {
    const okuyucu = new FileReader();
    okuyucu.onload = () => (typeof okuyucu.result === 'string' ? coz(okuyucu.result) : reddet(new Error('okunamadı')));
    okuyucu.onerror = () => reddet(new Error('okunamadı'));
    okuyucu.readAsDataURL(blob);
  });
}

/** JPEG gibi türleri şablonun kabul ettiği PNG'ye çevirir. */
async function pngYap(blob: Blob): Promise<string> {
  const resim = await createImageBitmap(blob);
  const tuval = document.createElement('canvas');
  tuval.width = resim.width;
  tuval.height = resim.height;
  tuval.getContext('2d')?.drawImage(resim, 0, 0);
  resim.close();
  return tuval.toDataURL('image/png');
}

/** Logoyu indirip şablonun kabul ettiği data URL'ye çevirir (PNG, SVG, WebP; diğerleri PNG'ye). */
async function logoIndir(adres: string): Promise<string | null> {
  if (!logoKaynagiGecerli(adres)) return null;
  try {
    const yanit = await fetch(adres, { signal: AbortSignal.timeout(ZAMAN_ASIMI_MS) });
    if (!yanit.ok) return null;
    const blob = await yanit.blob();
    if (blob.size === 0 || blob.size > GORSEL_LOGO_AZAMI_BAYT || !blob.type.startsWith('image/')) return null;
    const dataUrl = DOGRUDAN_TUR.includes(blob.type) ? await dataUrlOku(blob) : await pngYap(blob);
    return dataUrl.length <= GORSEL_LOGO_AZAMI_URL ? dataUrl : null;
  } catch {
    return null;
  }
}

export const gorselMacService = {
  /** Önümüzdeki saatlerdeki Türk takımı maçları (arhaval.com). */
  async yaklasanlar(): Promise<ArhavalMac[]> {
    const yanit = await fetch(`${GORSEL_ARHAVAL_COM_URL}/api/gorsel/yaklasan-maclar?saat=${GORSEL_MAC_PENCERESI_SAAT}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(ZAMAN_ASIMI_MS),
    });
    if (!yanit.ok) throw new Error(`arhaval.com maç listesi alınamadı (HTTP ${yanit.status})`);
    return arhavalMacListesiSchema.parse(await yanit.json()).maclar;
  },

  /** Son saatlerde biten Türk takımı maçları: skor, haritalar, iki takımın istatistikleri (arhaval.com). */
  async bitenler(): Promise<BitenMac[]> {
    const yanit = await fetch(`${GORSEL_ARHAVAL_COM_URL}/api/gorsel/biten-maclar?saat=${GORSEL_BITEN_MAC_SAAT}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(ZAMAN_ASIMI_MS),
    });
    if (!yanit.ok) throw new Error(`arhaval.com biten maç listesi alınamadı (HTTP ${yanit.status})`);
    return bitenMacListesiSchema.parse(await yanit.json()).maclar;
  },

  /** Son N günün Türk takımı maçları, bizim oyuncuların istatistikleriyle (X Masası karnesi). */
  async oyuncuMaclari(gun: number): Promise<SeriesMatch[]> {
    const yanit = await fetch(`${GORSEL_ARHAVAL_COM_URL}/api/gorsel/oyuncu-maclari?gun=${gun}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(ZAMAN_ASIMI_MS),
    });
    if (!yanit.ok) throw new Error(`arhaval.com oyuncu maçları alınamadı (HTTP ${yanit.status})`);
    return seriesMatchListSchema.parse(await yanit.json()).maclar;
  },

  /**
   * Kapak fotoğrafı → data URL. HD fotoğraf alanını (2160×1716) tam karşılayacak boyuta küçültülür
   * ve JPEG yapılır (%92'den başlayıp istek bütçesine sığana dek); bu boyutun üstü çizimde zaten
   * kullanılmaz. Alandan küçük ve hafif dosya olduğu gibi gider. Asla büyütülmez.
   */
  async fotoHazirla(dosya: File): Promise<{ ok: true; foto: string } | { ok: false; hata: string }> {
    if (!FOTO_TURLERI.includes(dosya.type)) return { ok: false, hata: 'Fotoğraf JPEG, PNG ya da WebP olmalı.' };
    const resim = await createImageBitmap(dosya);
    const k = Math.min(1, Math.max(FOTO_EN_AZ.w / resim.width, FOTO_EN_AZ.h / resim.height));
    if (k === 1 && dosya.size <= FOTO_DOGRUDAN_BAYT) { resim.close(); return { ok: true, foto: await dataUrlOku(dosya) }; }
    const tuval = document.createElement('canvas');
    tuval.width = Math.round(resim.width * k);
    tuval.height = Math.round(resim.height * k);
    const c = tuval.getContext('2d');
    if (!c) return { ok: false, hata: 'Fotoğraf işlenemedi.' };
    c.imageSmoothingQuality = 'high';
    c.drawImage(resim, 0, 0, tuval.width, tuval.height);
    resim.close();
    for (const kalite of FOTO_KALITELER) {
      const foto = tuval.toDataURL('image/jpeg', kalite);
      if (foto.length <= FOTO_AZAMI_URL) return { ok: true, foto };
    }
    return { ok: false, hata: 'Fotoğraf küçültüldükten sonra da çok büyük; başka bir fotoğraf dene.' };
  },

  /**
   * Yüklenen logo → data URL. SVG olduğu gibi; PNG/WebP'nin uzun kenarı 1600 px'i geçiyorsa PNG
   * olarak 1600'e küçültülür (istek bütçesi). Asla büyütülmez; boyut denetimi şablonda.
   */
  async logoHazirla(dosya: File): Promise<{ ok: true; logo: string } | { ok: false; hata: string }> {
    if (!DOGRUDAN_TUR.includes(dosya.type)) return { ok: false, hata: 'Logo PNG, SVG ya da WebP olmalı.' };
    if (dosya.size > GORSEL_LOGO_AZAMI_BAYT) return { ok: false, hata: 'Logo en fazla 2 MB olabilir.' };
    if (dosya.type === 'image/svg+xml') return { ok: true, logo: await dataUrlOku(dosya) };
    const resim = await createImageBitmap(dosya);
    const k = Math.min(1, LOGO_UZUN_KENAR / Math.max(resim.width, resim.height));
    if (k === 1) { resim.close(); return { ok: true, logo: await dataUrlOku(dosya) }; }
    const tuval = document.createElement('canvas');
    tuval.width = Math.round(resim.width * k);
    tuval.height = Math.round(resim.height * k);
    const c = tuval.getContext('2d');
    if (!c) return { ok: false, hata: 'Logo işlenemedi.' };
    c.imageSmoothingQuality = 'high';
    c.drawImage(resim, 0, 0, tuval.width, tuval.height);
    resim.close();
    const logo = tuval.toDataURL('image/png');
    return logo.length <= GORSEL_LOGO_AZAMI_URL ? { ok: true, logo } : { ok: false, hata: 'Logo dosyası çok büyük; daha sade bir dosya dene.' };
  },

  /**
   * arhaval.com'un bir takım logosunu (Supabase aynası; maç sonucunda iki takımınki de) şablonun
   * kabul ettiği data URL olarak indirir. Kaynak izinli değilse ya da inmezse null.
   */
  rakipLogosu: (adres: string) => logoIndir(adres),

  /**
   * Takıma kalıcı kaydedilmiş logolar (panelin kendi kaydı, /api/gorsel/takim-logo). Anahtar:
   * takimAnahtari(ad). Kayıt okunamazsa boş döner; akış arhaval.com logosuyla sürer.
   */
  // Okunamazsa sessizce boş dönmez: kayıtlı logo yerine başka logoyla post çıkmasın (kapalı hata).
  async kayitliLogolar(adlar: string[]): Promise<{ ok: true; logolar: Record<string, string> } | { ok: false; hata: string }> {
    try {
      const q = new URLSearchParams(adlar.map((a) => ['ad', a]));
      const yanit = await fetch(`/api/gorsel/takim-logo?${q}`, { signal: AbortSignal.timeout(ZAMAN_ASIMI_MS) });
      if (!yanit.ok) return { ok: false, hata: `Logo kütüphanesi okunamadı (HTTP ${yanit.status}); sayfayı yenile.` };
      const { logolar } = (await yanit.json()) as { logolar: Record<string, { logo: string }> };
      return { ok: true, logolar: Object.fromEntries(Object.entries(logolar).map(([k, v]) => [k, v.logo])) };
    } catch {
      return { ok: false, hata: 'Logo kütüphanesi okunamadı (bağlantı); sayfayı yenile.' };
    }
  },

  /** Logoyu takıma kalıcı kaydeder; sonraki maçlarda kendiliğinden gelir. */
  async logoKaydet(ad: string, logo: string): Promise<{ ok: true } | { ok: false; hata: string }> {
    try {
      // Boyutu tarayıcı ölçer (yalnız bilgi); sunucu görseli işlemez.
      const im = new Image();
      im.src = logo;
      await im.decode().catch(() => undefined);
      const boyut = im.naturalWidth ? { genislik: im.naturalWidth, yukseklik: im.naturalHeight } : {};
      const yanit = await fetch('/api/gorsel/takim-logo', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ad, logo, ...boyut }) });
      if (yanit.ok) return { ok: true };
      const govde = (await yanit.json().catch(() => ({}))) as { error?: unknown };
      return { ok: false, hata: typeof govde.error === 'string' ? govde.error : `HTTP ${yanit.status}` };
    } catch {
      return { ok: false, hata: 'Sunucuya ulaşılamadı' };
    }
  },

  /** Takımın kalıcı logo kaydını siler. */
  async logoKaydiSil(ad: string): Promise<boolean> {
    const yanit = await fetch(`/api/gorsel/takim-logo?${new URLSearchParams({ ad })}`, { method: 'DELETE' }).catch(() => null);
    return Boolean(yanit?.ok);
  },

  /** Seçilen maçın formu: her şey dolu gelir, kişi önizlemede kontrol edip indirir. */
  async form(mac: ArhavalMac): Promise<GorselMacFormSonucu> {
    const ozet = macOzeti(mac);
    if (ozet.engeller.length > 0) return { ok: false, hata: ozet.engeller.join(' · ') };

    const { rakipLogoUrl, ...form } = macFormu(mac);
    const notlar = [...ozet.notlar];
    if (rakipLogoUrl) {
      form.rakipLogo = await logoIndir(rakipLogoUrl);
      if (!form.rakipLogo) notlar.push(`${mac.rakip.ad} logosu indirilemedi, formdan yükle`);
    }
    return { ok: true, form, notlar };
  },
};
