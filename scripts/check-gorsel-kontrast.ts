/**
 * Görsel Stüdyosu: maç sonucu şablonunun "logo zemine göre seçilir" kuralının doğrulaması.
 * Şablonu sunucu çiziminin AYNISIYLA (Playwright Chromium) açar, `CHECK.logoSecimi`yi okur.
 * Chromium gerekir (`pnpm gorsel:tarayici` ya da PLAYWRIGHT_CHROMIUM_PATH); ağa ve veritabanına dokunmaz.
 *
 *   pnpm check:gorsel-kontrast
 *
 * KURAL (gorsel/sablonlar/mac-sonucu.html, logoSec; 3 Ara 2026): renkli logo zeminle renk farkı ΔE ≥ 40 ve
 * parlaklık oranı ≥ 1.25:1 ise renkli kalır (ΔE 40–60 bilgi notu). Değilse açık zeminde koyu tek renge, koyu
 * zeminde beyaza (beyaz dosya yoksa beyaz tek renk) geçer; tek renge çevrilince bilgi notu. Seçilen yine
 * seçilmiyorsa dosya inmez. Üç zemin: beyaz kutu (1. sayfa), karbon şerit ve beyaz başlık (2. sayfa).
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { bitenMacSchema, macSonucuVerisi } from '../src/lib/gorsel/mac-sonucu';
import { gorselRenderService } from '../src/services/gorsel-render.service';

let passed = 0;
const failures: string[] = [];
function eq(name: string, actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) { passed += 1; return; }
  failures.push(`${name} — beklenen ${JSON.stringify(expected)}, gelen ${JSON.stringify(actual)}`);
}

type Secim = { ad: string; surum: 'renk' | 'beyaz' | 'koyu'; siluet: boolean; fark: number; kontrast: number };
type Denetim = { uyarilar?: string[]; notlar?: string[]; logoSecimi?: Secim[]; logoSecimiBaslik?: Secim[] };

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

  // Tek renk SVG (400×400 daire).
  const daire = (renk: string) => `data:image/svg+xml;base64,${Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><circle cx="200" cy="200" r="190" fill="${renk}"/></svg>`,
  ).toString('base64')}`;
  const uyariVar = (d: Denetim, ad: string) => d.uyarilar?.some((u) => u.startsWith(`logo zeminde seçilmiyor: ${ad}`)) ?? false;

  // Aurora turkuazı (#0FC6BB) beyaz kutuda 1.9:1: eşik 1.5, renkli kalır, indirme durmaz, not düşer.
  const aurora = await ciz('Aurora Gaming', 'aurora-gaming', 'takimlar/aurora/logo-renk.png', 'Lynn Vision', 'takimlar/ef/logo-renk.png', 'sonuc');
  eq('Aurora beyaz kutuda renkli', secim(aurora, 0), 'renk');
  eq('Aurora beyaz kutuda uyarı yok', uyariVar(aurora, 'AURORA'), false);
  eq('Aurora ΔE 40–60 bilgi notu', aurora.notlar?.filter((n) => n.includes('AURORA')), ['logo kontrastı düşük: AURORA (ΔE 49)']);

  // Sarı rakip (#FFE14D) beyaz kutuda ~1.2:1: koyu tek renge geçer, indirme durmaz, not düşer.
  const sari = await ciz('Eternal Fire', 'eternal-fire', 'takimlar/ef/logo-renk.png', 'Takım Sarı', daire('#FFE14D'), 'sonuc');
  eq('sarı rakip beyaz kutuda koyu tek renk', [secim(sari, 1), sari.logoSecimi?.[1]?.siluet], ['koyu', true]);
  eq('sarı rakip uyarı yok', uyariVar(sari, 'TAKIM SARI'), false);
  eq('sarı rakip tek renk notu', sari.notlar?.some((n) => n.startsWith('logo tek renge çevrildi: TAKIM SARI (koyu')), true);
  // Aynı sarı koyu şeritte zaten okunur: renkli kalır.
  const sariTablo = await ciz('Eternal Fire', 'eternal-fire', 'takimlar/ef/logo-renk.png', 'Takım Sarı', daire('#FFE14D'), 'tablo');
  eq('sarı rakip koyu şeritte renkli', secim(sariTablo, 1), 'renk');

  // Beyaz siluet rakip (beyaz dosyası yok) beyaz kutuda: koyu tek renk; koyu şeritte renkli (beyaz) kalır.
  const acikSonuc = await ciz('Eternal Fire', 'eternal-fire', 'takimlar/ef/logo-renk.png', 'Takım X', 'takimlar/aurora/logo.png', 'sonuc');
  const acikTablo = await ciz('Eternal Fire', 'eternal-fire', 'takimlar/ef/logo-renk.png', 'Takım X', 'takimlar/aurora/logo.png', 'tablo');
  eq('beyaz rakip beyaz kutuda koyu tek renk', secim(acikSonuc, 1), 'koyu');
  eq('beyaz rakip beyaz kutuda uyarı yok', uyariVar(acikSonuc, 'TAKIM X'), false);
  eq('beyaz rakip koyu şeritte renkli', secim(acikTablo, 1), 'renk');

  // Çok renkli logo ortalamaya indirgenmez: koyu gövde + geniş beyaz halka koyu şeritte renkli kalır;
  // koyu gövde + kıl kadar beyaz çizgi okunmaz → beyaz dosya yoksa beyaz tek renge geçer.
  const svg = (halka: number) => `data:image/svg+xml;base64,${Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><circle cx="200" cy="200" r="190" fill="#ffffff"/><circle cx="200" cy="200" r="${190 - halka}" fill="#0a1a20"/></svg>`,
  ).toString('base64')}`;
  const genis = await ciz('Eternal Fire', 'eternal-fire', 'takimlar/ef/logo-renk.png', 'Takım Y', svg(60), 'tablo');
  const ince = await ciz('Eternal Fire', 'eternal-fire', 'takimlar/ef/logo-renk.png', 'Takım Y', svg(4), 'tablo');
  eq('koyu gövde + geniş beyaz halka renkli kalır', secim(genis, 1), 'renk');
  eq('koyu gövde + ince çizgi beyaz tek renk', [secim(ince, 1), ince.logoSecimi?.[1]?.siluet], ['beyaz', true]);
  eq('koyu gövde + ince çizgi uyarı yok', uyariVar(ince, 'TAKIM Y'), false);

  // Orta gri (#5f5f5f) koyu şeritte parlaklık 2.5:1 ama renk farkı ΔE < 40: beyaz tek renge geçer.
  const griTablo = await ciz('Eternal Fire', 'eternal-fire', 'takimlar/ef/logo-renk.png', 'Takım Z', daire('#5f5f5f'), 'tablo');
  eq('gri koyu şeritte beyaz tek renk', [secim(griTablo, 1), griTablo.logoSecimi?.[1]?.siluet], ['beyaz', true]);
  eq('gri uyarı yok', uyariVar(griTablo, 'TAKIM Z'), false);

  // Beyaz başlık (2. sayfa, 8 Ara 2026 haber ailesi): üç logo da renkli kalır (Aurora turkuazı, MOUZ kırmızısı,
  // FUT gece petrolü beyaz zeminden yeterince ayrı).
  const mouz = `data:image/svg+xml;base64,${readFileSync(path.join(__dirname, 'fixtures/logolar/mouz.svg')).toString('base64')}`;
  const bas = await ciz('Aurora Gaming', 'aurora-gaming', 'takimlar/aurora/logo-renk.png', 'MOUZ', mouz, 'tablo');
  const bas2 = await ciz('FUT', 'fut-2', 'takimlar/fut/logo-renk.png', 'MOUZ', mouz, 'tablo');
  const sb = (d: Denetim, i: number) => d.logoSecimiBaslik?.[i]?.surum;
  eq('başlıkta Aurora renkli', sb(bas, 0), 'renk');
  eq('başlıkta MOUZ kırmızı kalır', sb(bas, 1), 'renk');
  eq('başlıkta FUT renkli', sb(bas2, 0), 'renk');
  eq('başlıkta uyarı yok', bas.uyarilar?.filter((u) => u.startsWith('logo zeminde')), []);

  if (failures.length) { console.error(`✗ ${failures.length} hata, ${passed} geçti\n- ${failures.join('\n- ')}`); process.exit(1); }
  console.log(`✓ ${passed} kontrol geçti`);
  process.exit(0);
}

main().catch((e: unknown) => { console.error(e); process.exit(1); });
