/**
 * Görsel Stüdyosu: maç sonucu kilitleri — "ya onaylanan görselin aynısı ya hiç".
 * Şablonu sunucu çiziminin AYNISIYLA (Playwright Chromium) açar; ağa ve veritabanına dokunmaz.
 *
 *   pnpm check:gorsel-kilit
 *
 *  - Veri kilidi: tek harita istatistiği (FUT–MOUZ, 18 raunt; KAST × R / 100 tam sayı değil) kartı
 *    kilitler, veri dönüşümü reddeder, şablon da (ikinci kapı) uyarır.
 *  - Font: fontta olmayan karakter (Kiril nick) ve açılamayan font dosyası uyarıdır.
 *  - Dış kaynak: şablon dışarıdan dosya yüklerse uyarıdır.
 * Uyarı varsa sunucu dosya teslim etmez (gorsel-render.service).
 */

import { promises as fs, readFileSync } from 'node:fs';
import path from 'node:path';
import { SERI_EKSIK, bitenMacOzeti, bitenMacSchema, macSonucuVerisi, veriEngelleri, type BitenMac } from '../src/lib/gorsel/mac-sonucu';
import { gorselRenderService } from '../src/services/gorsel-render.service';

let passed = 0;
const failures: string[] = [];
function eq(name: string, actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) { passed += 1; return; }
  failures.push(`${name} — beklenen ${JSON.stringify(expected)}, gelen ${JSON.stringify(actual)}`);
}

type Denetim = { uyarilar?: string[] };
const FIX = path.join(__dirname, 'fixtures');
const SABLON_KOK = path.join(__dirname, '..', 'gorsel', 'sablonlar');
const mac = (ad: string): BitenMac => bitenMacSchema.parse(JSON.parse(readFileSync(path.join(FIX, ad), 'utf8')));
const LOGOLAR = { takim: 'takimlar/aurora/logo-renk.png', rakip: 'takimlar/ef/logo-renk.png' };
const FOTO = 'ortak/zemin/post-hd.png';
const var_ = (d: Denetim, on: string) => d.uyarilar?.some((u) => u.startsWith(on)) ?? false;

async function ciz(m: BitenMac, sayfa: 'sonuc' | 'tablo', dosya = 'sablonlar/mac-sonucu.html'): Promise<Denetim> {
  const d = macSonucuVerisi(m, FOTO, LOGOLAR, sayfa);
  if (!d.ok) throw new Error(d.hatalar.join('; '));
  const { denetim } = await gorselRenderService.sayfaCiz(dosya, 'post', { ...d.veri, format: 'post', olcek: 2 });
  return denetim as Denetim;
}

/** Şablonun değiştirilmiş geçici kopyasıyla çizer (gorsel/sablonlar/_test-*.html), sonra siler. */
async function kopyaylaCiz(ad: string, degistir: (s: string) => string, m: BitenMac, sayfa: 'sonuc' | 'tablo'): Promise<Denetim> {
  const kaynak = await fs.readFile(path.join(SABLON_KOK, 'mac-sonucu.html'), 'utf8');
  const yeni = degistir(kaynak);
  if (yeni === kaynak) throw new Error(`${ad}: şablonda değiştirilecek yer bulunamadı`);
  const dosya = path.join(SABLON_KOK, `_test-${ad}.html`);
  await fs.writeFile(dosya, yeni);
  try { return await ciz(m, sayfa, `sablonlar/_test-${ad}.html`); } finally { await fs.rm(dosya, { force: true }); }
}

async function main() {
  const tek = mac('biten-mac-fut-mouz-tek-harita.json');
  const seri = mac('biten-mac-fut-mouz.json');
  const aurora = mac('biten-mac-aurora-1win.json');

  // Veri kilidi: 18 rauntluk tek harita (KAST 77.8 × 40 / 100 = 31.12) kilitli; seri toplamı (40) açık.
  eq('tek harita: veri engeli', veriEngelleri(tek).includes(SERI_EKSIK), true);
  eq('tek harita: kart kilitli', bitenMacOzeti(tek).kilit !== null, true);
  eq('tek harita: dönüşüm reddeder', macSonucuVerisi(tek, FOTO, LOGOLAR, 'tablo').ok, false);
  eq('seri toplamı: engel yok', veriEngelleri(seri), []);
  eq('seri toplamı: kart açık', bitenMacOzeti(seri).kilit, null);
  // Şablon ikinci kapı: dönüşümü atlayan veri de durur (KAST bir oyuncuda bozuk).
  const d = macSonucuVerisi(seri, FOTO, LOGOLAR, 'tablo');
  if (!d.ok) throw new Error(d.hatalar.join('; '));
  const bozuk = structuredClone(d.veri);
  bozuk.takimlar[0].oyuncular[0].kast = '77.8%';
  const { denetim: sablonKilit } = await gorselRenderService.sayfaCiz('sablonlar/mac-sonucu.html', 'post', { ...bozuk, format: 'post', olcek: 2 });
  eq('şablon: KAST seriyle tutmuyorsa uyarı', var_(sablonKilit as Denetim, 'istatistik seri toplamı değil'), true);

  // Font karakteri: Kiril nick uyarı; Türkçe ve Latin genişletilmiş harfler geçer.
  const kiril = structuredClone(aurora);
  kiril.takimlar[1].oyuncular[0].nick = 'Дима';
  const kirilD = await ciz(kiril, 'tablo');
  eq('Kiril nick: fontta olmayan karakter', var_(kirilD, 'fontta olmayan karakter: Д'), true);
  const turkce = structuredClone(aurora);
  turkce.takimlar[1].oyuncular[0].nick = 'ŞĞİÖÇÜışğüöçŽž';
  eq('Türkçe/Latin harfler geçer', var_(await ciz(turkce, 'tablo'), 'fontta olmayan'), false);
  eq('normal çizimde font ve dış kaynak uyarısı yok', (await ciz(aurora, 'sonuc')).uyarilar?.filter((u) => /^(font|dış kaynak)/.test(u)), []);

  // Bozuk font yolu: yedek fonta sessizce düşmez, uyarı verir.
  const bozukFont = await kopyaylaCiz('bozuk-font', (s) => s.replace('anton-400.woff2', 'anton-YOK.woff2'), aurora, 'sonuc');
  eq('bozuk font yolu: font açılamadı', var_(bozukFont, 'font açılamadı'), true);

  // Dış kaynak: şablon dışarıdan görsel isterse uyarı (sunucu isteği zaten keser).
  const dis = await kopyaylaCiz('dis-kaynak', (s) => s.replace('<div id="g"></div>', '<img src="https://cdn.example.com/x.png" alt=""><div id="g"></div>'), aurora, 'sonuc');
  eq('dış kaynak: uyarı', var_(dis, 'dış kaynak yüklendi: cdn.example.com'), true);

  if (failures.length) { console.error(`✗ ${failures.length} hata, ${passed} geçti\n- ${failures.join('\n- ')}`); process.exit(1); }
  console.log(`✓ ${passed} kontrol geçti`);
  process.exit(0);
}

main().catch((e: unknown) => { console.error(e); process.exit(1); });
