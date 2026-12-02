/**
 * Görsel Stüdyosu: maç sonucu şablonunun "logo zemine göre seçilir" kuralının doğrulaması.
 * Şablonu sunucu çiziminin AYNISIYLA (Playwright Chromium) açar, `CHECK.logoSecimi`yi okur.
 * Chromium gerekir (`pnpm gorsel:tarayici` ya da PLAYWRIGHT_CHROMIUM_PATH); ağa ve veritabanına dokunmaz.
 *
 *   pnpm check:gorsel-kontrast
 *
 * KURAL (gorsel/sablonlar/mac-sonucu.html, logoSec): renkli logo zeminle 3:1 altındaysa ve beyaz
 * sürüm daha iyiyse beyaz kullanılır; seçilen 2:1 altındaysa dosya inmez, 2–3 arası bilgi notu.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { bitenMacSchema, macSonucuVerisi } from '../src/lib/gorsel/mac-sonucu';
import { gorselRenderService } from '../src/services/gorsel-render.service';
import { logoyuVektorlestir } from '../src/lib/gorsel/logo-vektor-node';

let passed = 0;
const failures: string[] = [];
function eq(name: string, actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) { passed += 1; return; }
  failures.push(`${name} — beklenen ${JSON.stringify(expected)}, gelen ${JSON.stringify(actual)}`);
}

type Secim = { ad: string; surum: 'renk' | 'beyaz'; kontrast: number };
type Denetim = { uyarilar?: string[]; notlar?: string[]; logoSecimi?: Secim[] };

const fikstur = bitenMacSchema.parse(JSON.parse(readFileSync(path.join(__dirname, 'fixtures/biten-mac-ef-lynn.json'), 'utf8')));
// Fotoğraf olarak HD zemin (2160×2880): kapak alanını büyütmeden doldurur.
const FOTO = 'ortak/zemin/post-hd.png';

async function ciz(takimAd: string, slug: string, takimLogo: string, rakipAd: string, rakipLogo: string, sayfa: 'sonuc' | 'tablo'): Promise<Denetim> {
  const mac = { ...fikstur, takimlar: [{ ...fikstur.takimlar[0], ad: takimAd, slug }, { ...fikstur.takimlar[1], ad: rakipAd }] as typeof fikstur.takimlar };
  const d = macSonucuVerisi(mac, FOTO, { takim: takimLogo, rakip: rakipLogo }, sayfa);
  if (!d.ok) throw new Error(d.hatalar.join('; '));
  const { denetim } = await gorselRenderService.sayfaCiz('sablonlar/mac-sonucu.html', 'post', { ...d.veri, format: 'post', olcek: 2 });
  return denetim as Denetim;
}
// Şablon seçimi takım sırasıyla yazar (0 = bizim takım, 1 = rakip).
const secim = (d: Denetim, i: number) => d.logoSecimi?.[i]?.surum;

async function main() {
  // FUT: renkli = gece petrolü. Beyaz kutuda renkli, koyu şeritte beyaz.
  const futSonuc = await ciz('FUT', 'fut-2', 'takimlar/fut/logo-renk.png', 'Lynn Vision', 'takimlar/ef/logo-renk.png', 'sonuc');
  const futTablo = await ciz('FUT', 'fut-2', 'takimlar/fut/logo-renk.png', 'Lynn Vision', 'takimlar/ef/logo-renk.png', 'tablo');
  eq('FUT 1. sayfa beyaz kutuda renkli', secim(futSonuc, 0), 'renk');
  eq('FUT 2. sayfa koyu şeritte beyaz', secim(futTablo, 0), 'beyaz');
  eq('FUT 2. sayfada uyarı yok', futTablo.uyarilar?.filter((u) => u.startsWith('logo zeminde')), []);

  // EF altın: iki zeminde de renkli kalır (koyu şerit 6.5:1, beyaz kutu 3.1:1; beyaz sürüm orada daha kötü).
  const efSonuc = await ciz('Eternal Fire', 'eternal-fire', 'takimlar/ef/logo-renk.png', 'Lynn Vision', 'takimlar/bbl/logo-renk.png', 'sonuc');
  const efTablo = await ciz('Eternal Fire', 'eternal-fire', 'takimlar/ef/logo-renk.png', 'Lynn Vision', 'takimlar/bbl/logo-renk.png', 'tablo');
  eq('EF 2. sayfa renkli', secim(efTablo, 0), 'renk');
  eq('EF 1. sayfa renkli kalır', secim(efSonuc, 0), 'renk');
  eq('EF 1. sayfa kontrast uyarısı yok', efSonuc.uyarilar?.some((u) => u.startsWith('logo zeminde')), false);

  // Beyaz sürümü olmayan açık renkli rakip (beyaz siluet): beyaz kutuda görünmez → dosya inmez.
  const acikSonuc = await ciz('Eternal Fire', 'eternal-fire', 'takimlar/ef/logo-renk.png', 'Takım X', 'takimlar/aurora/logo.png', 'sonuc');
  const acikTablo = await ciz('Eternal Fire', 'eternal-fire', 'takimlar/ef/logo-renk.png', 'Takım X', 'takimlar/aurora/logo.png', 'tablo');
  eq('açık rakip beyaz kutuda uyarı', acikSonuc.uyarilar?.some((u) => /^logo zeminde seçilmiyor: TAKIM X \(.*beyaz sürümü yok\)$/.test(u)), true);
  eq('açık rakip koyu şeritte sorun yok', acikTablo.uyarilar?.some((u) => u.startsWith('logo zeminde')), false);

  // Çok renkli logo ortalamaya indirgenmez: koyu gövde + geniş beyaz halka (Liquid gibi) koyu şeritte
  // okunur, geçer; koyu gövde + kıl kadar beyaz çizgi okunmaz, durur. (Yapay SVG, 400×400.)
  const svg = (halka: number) => `data:image/svg+xml;base64,${Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><circle cx="200" cy="200" r="190" fill="#ffffff"/><circle cx="200" cy="200" r="${190 - halka}" fill="#0a1a20"/></svg>`,
  ).toString('base64')}`;
  const genis = await ciz('Eternal Fire', 'eternal-fire', 'takimlar/ef/logo-renk.png', 'Takım Y', svg(60), 'tablo');
  const ince = await ciz('Eternal Fire', 'eternal-fire', 'takimlar/ef/logo-renk.png', 'Takım Y', svg(4), 'tablo');
  eq('koyu gövde + geniş beyaz halka koyu şeritte geçer', genis.uyarilar?.some((u) => u.startsWith('logo zeminde')), false);
  eq('koyu gövde + ince çizgi koyu şeritte durur', ince.uyarilar?.some((u) => u.startsWith('logo zeminde seçilmiyor: TAKIM Y')), true);

  // Orta gri tek renk (#5f5f5f) koyu şeritte ~2.5:1: görünür ama zayıf → indirme durmaz, not düşer.
  const gri = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><circle cx="200" cy="200" r="190" fill="#5f5f5f"/></svg>').toString('base64')}`;
  const griTablo = await ciz('Eternal Fire', 'eternal-fire', 'takimlar/ef/logo-renk.png', 'Takım Z', gri, 'tablo');
  eq('2–3:1 arası uyarı değil', griTablo.uyarilar?.some((u) => u.startsWith('logo zeminde')), false);
  eq('2–3:1 arası bilgi notu', griTablo.notlar?.some((n) => n.startsWith('logo kontrastı düşük: TAKIM Z')), true);

  // Vektöre çevrilen logo (scripts/gorsel-logo-vektor.ts) HD'de "kaynak küçük" demez; aynı logonun
  // 495×249 rasteri der (1win, 2 Ara 2026). Vektör 8x boyutla yazıldığı için naturalWidth yeter.
  const winPng = readFileSync(path.join(__dirname, 'fixtures/logo-1win-495.png'));
  const winVektor = await logoyuVektorlestir(winPng);
  const veriUrl = (tur: string, b: Buffer) => `data:${tur};base64,${b.toString('base64')}`;
  const kucuk = (d: Denetim) => d.uyarilar?.some((u) => u.startsWith('logo kaynağı küçük')) ?? false;
  if (winVektor.durum !== 'kabul') failures.push(`1win vektörü kabul edilmedi: ${winVektor.durum}`);
  else {
    for (const sayfa of ['sonuc', 'tablo'] as const) {
      const raster = await ciz('Eternal Fire', 'eternal-fire', 'takimlar/ef/logo-renk.png', '1win', veriUrl('image/png', winPng), sayfa);
      const vektor = await ciz('Eternal Fire', 'eternal-fire', 'takimlar/ef/logo-renk.png', '1win', veriUrl('image/svg+xml', Buffer.from(winVektor.svg)), sayfa);
      eq(`1win rasteri HD'de kaynak küçük (${sayfa})`, kucuk(raster), sayfa === 'sonuc');
      eq(`1win vektörü HD'de kaynak küçük demez (${sayfa})`, kucuk(vektor), false);
    }
  }

  if (failures.length) { console.error(`✗ ${failures.length} hata, ${passed} geçti\n- ${failures.join('\n- ')}`); process.exit(1); }
  console.log(`✓ ${passed} kontrol geçti`);
  process.exit(0);
}

main().catch((e: unknown) => { console.error(e); process.exit(1); });
