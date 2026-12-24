/**
 * Görsel Stüdyosu sunucu çizimi.
 *
 * Şablon, panel önizlemesindeki HTML'in AYNISIDIR. Burada başsız Chromium ile
 * 4x ölçekte çizilir, ardından zeminle birleştirilir (lib/gorsel/birlestir).
 *
 * - Vercel'de @sparticuz/chromium, yerelde Playwright'ın Chromium'u kullanılır.
 * - Sayfa sanal bir adresten açılır; bütün istekler `gorsel/` klasöründen
 *   karşılanır, dışarıya hiçbir ağ isteği çıkmaz (data: URL'ler hariç).
 * - Şablonun kendi denetimi (window.CHECK) uyarı verirse dosya teslim edilmez.
 */

import type { Browser, BrowserContext } from 'playwright-core';
import {
  GORSEL_CIKTILAR,
  GORSEL_CIZIM_OLCEGI,
  GORSEL_FORMAT_YUKSEKLIK,
  GORSEL_SABLONLAR,
  GORSEL_SAYFA_GENISLIGI,
} from '@/constants/gorsel';
import type { GorselRenderIstek } from '@/lib/validations/gorsel';
import { birlestir } from '@/lib/gorsel/birlestir';
import { youtubeKes, youtubeKesimi } from '@/lib/gorsel/youtube';
import { HIZA_AZAMI_TUR, HIZA_TOLERANS, hizaBirlestir, hizaHatasi, type HizaDuzeltmesi, type Olcum } from '@/lib/gorsel/hiza';
import { gorselVarlikService } from './gorsel-varlik.service';

const SANAL_KOK = 'https://gorsel.arhaval.local/';
const GPU_BAYRAGI = /^--(use-gl|use-angle|enable-unsafe-swiftshader|in-process-gpu|ignore-gpu-blocklist)/;
const CIZIM_SURESI_MS = 30_000;

export type GorselRenderSonucu =
  | { ok: true; png: Buffer; dosyaAdi: string; youtube?: { png: Buffer; dosyaAdi: string } }
  | { ok: false; uyarilar: string[] };

interface Tarayici {
  tarayici: Browser;
  /** Tek bağlam: Chromium --single-process modunda birden fazla bağlamla kararsız. */
  baglam: BrowserContext;
}

let tarayiciSozu: Promise<Tarayici> | null = null;

/**
 * Linux sunucularda (Vercel dahil) @sparticuz/chromium; Windows/macOS'ta
 * Playwright'ın kurduğu Chromium (`pnpm gorsel:tarayici`) ya da PLAYWRIGHT_CHROMIUM_PATH.
 */
async function tarayiciBaslat(): Promise<Browser> {
  const { chromium } = await import('playwright-core');
  if (process.platform === 'linux' && !process.env.PLAYWRIGHT_CHROMIUM_PATH) {
    const paket = (await import('@sparticuz/chromium')).default;
    // SwiftShader (yazılımla GPU taklidi) yerine doğrudan yazılım çizimi: ~%25 daha az bellek,
    // daha hızlı; çıktı gözle ayırt edilemiyor. Sunucu fonksiyonunun 1 GB sınırı için gerekli.
    const args = [...paket.args.filter((a) => !GPU_BAYRAGI.test(a)), '--disable-gpu'];
    return chromium.launch({ executablePath: await paket.executablePath(), args, headless: true });
  }
  return chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined });
}

async function tarayiciAc(): Promise<Tarayici> {
  const tarayici = await tarayiciBaslat();
  const baglam = await tarayici.newContext({ deviceScaleFactor: GORSEL_CIZIM_OLCEGI });
  // --single-process modunda son sayfa kapanınca Chromium da kapanıyor; ikinci çizim
  // "browser has been closed" ile düşüyordu. Boş bir sayfa tarayıcıyı ayakta tutar.
  await baglam.newPage();
  return { tarayici, baglam };
}

/** Sıcak fonksiyonda tarayıcı yeniden kullanılır; kopmuşsa yenisi açılır. */
async function tarayici(): Promise<Tarayici> {
  if (tarayiciSozu) {
    const t = await tarayiciSozu.catch(() => null);
    if (t?.tarayici.isConnected()) return t;
  }
  tarayiciSozu = tarayiciAc();
  return tarayiciSozu;
}

/** Dosya adı kökü (boyutsuz, uzantısız). */
function dosyaKoku(istek: GorselRenderIstek): string {
  // Türkçe harfler sadeleşir (İ→I, ı→i, ş→s…): NFKD'nin ayırdığı noktalar atılır; yoksa "BİLETİ" → "BI-LETI".
  const parca = (s: string) => s.replace(/ı/g, 'i').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  if (istek.sablon === 'mac-sonucu') {
    const [a, b] = istek.veri.takimlar;
    const sayfa = istek.veri.sayfa === 'sonuc' ? '1-Sonuc' : '2-Istatistik';
    return `${parca(a.ad)}-${parca(b.ad)}-${sayfa}`;
  }
  if (istek.sablon === 'haber') return `Haber-${parca(istek.veri.baslik).slice(0, 48) || 'Arhaval'}`;
  if (istek.sablon === 'karne') return `Karne-${parca(`${istek.veri.baslik}-${istek.veri.ust}`)}`;
  if (istek.sablon === 'kapanis') {
    const t = istek.veri.takimlar;
    return t ? `${parca(t[0])}-${parca(t[1])}-3-Kapanis` : 'Kapanis';
  }
  return `${parca(istek.veri.takim.ad)}-${parca(istek.veri.rakip.ad)}-Mac-Gunu`;
}

/**
 * Dosya adı. YouTube kesimi olan şablonlarda (ve carousel'ın kapanışında) Instagram dosyası
 * "<ad>-instagram-WxH.png"; diğerleri "<ad>-WxH.png" (maç günü).
 */
function dosyaAdi(istek: GorselRenderIstek, tur?: 'instagram' | 'youtube'): string {
  const t = GORSEL_CIKTILAR[istek.cikti];
  const y = tur === 'youtube' ? youtubeKesimi(t.genislik).yukseklik : t.yukseklik;
  return `${dosyaKoku(istek)}${tur ? `-${tur}` : ''}-${t.genislik}x${y}.png`;
}

interface SayfaCizimi { katman: Buffer; denetim: { uyarilar?: string[] } & Partial<Olcum> }

/** Tarayıcı çizim sırasında düşerse (sıcak fonksiyonda nadiren) bir kez yeni tarayıcıyla denenir. */
function tarayiciDustu(e: unknown): boolean {
  return e instanceof Error && /has been closed|Target crashed|Browser closed|disconnected/i.test(e.message);
}

export const gorselRenderService = {
  async render(istek: GorselRenderIstek): Promise<GorselRenderSonucu> {
    try {
      return await this.ciz(istek);
    } catch (e) {
      if (!tarayiciDustu(e)) throw e;
      tarayiciSozu = null;
      return this.ciz(istek);
    }
  },

  async ciz(istek: GorselRenderIstek): Promise<GorselRenderSonucu> {
    const tanim = GORSEL_CIKTILAR[istek.cikti];
    const sablon = GORSEL_SABLONLAR[istek.sablon];
    // olcek: teslim boyutu / sayfa genişliği. Şablon "kaynağından büyük" denetimini buna göre yapar.
    const veri: Record<string, unknown> = { ...istek.veri, format: tanim.format, olcek: tanim.genislik / GORSEL_SAYFA_GENISLIGI };
    const zeminYolu = sablon.zemin?.[istek.cikti] ?? tanim.zemin;
    const zemin = await gorselVarlikService.oku(zeminYolu);
    if (!zemin) throw new Error(`Zemin bulunamadı: ${zeminYolu}`);

    let cizim = await this.sayfaCiz(sablon.dosya, tanim.format, veri);
    if (cizim.denetim.uyarilar?.length) return { ok: false, uyarilar: cizim.denetim.uyarilar };

    if (sablon.hiza) {
      // Ölç → düzelt → yeniden çiz; hata tolerans altına inene dek (lib/gorsel/hiza).
      const kural = `${istek.sablon}/${String((istek.veri as { sayfa?: string }).sayfa ?? '')}`;
      let hiza: HizaDuzeltmesi = {};
      for (let tur = 1; ; tur++) {
        const { default: sharp } = await import('sharp');
        const { data, info } = await sharp(cizim.katman).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        const { duzeltme, enBuyuk } = hizaHatasi(kural, { veri: data, genislik: info.width, yukseklik: info.height, olcek: GORSEL_CIZIM_OLCEGI },
          { R: cizim.denetim.R ?? {}, IMG: cizim.denetim.IMG ?? [] });
        if (enBuyuk <= HIZA_TOLERANS) break;
        if (tur >= HIZA_AZAMI_TUR) return { ok: false, uyarilar: [`hiza ${HIZA_AZAMI_TUR} turda oturmadı (kalan ${enBuyuk.toFixed(2)} px)`] };
        hiza = hizaBirlestir(hiza, duzeltme);
        cizim = await this.sayfaCiz(sablon.dosya, tanim.format, { ...veri, hiza });
        if (cizim.denetim.uyarilar?.length) return { ok: false, uyarilar: cizim.denetim.uyarilar };
      }
    }
    const png = await birlestir(cizim.katman, zemin.veri, tanim.genislik, tanim.yukseklik, { gren: sablon.gren });
    if (!sablon.youtube) return { ok: true, png, dosyaAdi: dosyaAdi(istek, istek.sablon === 'kapanis' ? 'instagram' : undefined) };
    // YouTube gönderisi: aynı çizimden 4:5 kesim (yeniden çizim yok).
    const youtube = { png: await youtubeKes(png, tanim.genislik), dosyaAdi: dosyaAdi(istek, 'youtube') };
    return { ok: true, png, dosyaAdi: dosyaAdi(istek, 'instagram'), youtube };
  },

  async sayfaCiz(dosya: string, format: keyof typeof GORSEL_FORMAT_YUKSEKLIK, veri: Record<string, unknown>): Promise<SayfaCizimi> {
    const { baglam } = await tarayici();
    const sayfa = await baglam.newPage();
    try {
      await sayfa.setViewportSize({ width: GORSEL_SAYFA_GENISLIGI, height: GORSEL_FORMAT_YUKSEKLIK[format] });
      await sayfa.route('**/*', async (route) => {
        const url = route.request().url();
        if (!url.startsWith(SANAL_KOK)) return route.abort();
        const v = await gorselVarlikService.oku(decodeURIComponent(new URL(url).pathname));
        return v ? route.fulfill({ body: v.veri, contentType: v.icerikTuru }) : route.fulfill({ status: 404 });
      });
      await sayfa.addInitScript((d) => { (window as unknown as { GORSEL_VERI: unknown }).GORSEL_VERI = d; }, veri);
      await sayfa.goto(SANAL_KOK + dosya);
      await sayfa.waitForFunction(() => document.title === 'ready', undefined, { timeout: CIZIM_SURESI_MS });
      const denetim = (await sayfa.evaluate(() => (window as unknown as { CHECK?: SayfaCizimi['denetim'] }).CHECK)) ?? { uyarilar: ['şablon denetimi okunamadı'] };
      if (!denetim.uyarilar) denetim.uyarilar = ['şablon denetimi okunamadı'];
      const katman = denetim.uyarilar.length ? Buffer.alloc(0) : await sayfa.screenshot({ omitBackground: true, type: 'png' });
      return { katman, denetim };
    } finally {
      // Birleştirmeden önce kapat: sayfanın belleği Chromium'da boşa dursun istemiyoruz.
      await sayfa.close();
    }
  },
};
