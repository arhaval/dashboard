/**
 * Görsel Stüdyosu: düz renkli logo vektörleştirmesi ve orijinalle karşılaştırma (src/lib/gorsel/logo-vektor.ts).
 * Ağa ve veritabanına dokunmaz; OpenCV.js (wasm) ve sharp yerelde çalışır.
 *
 *   pnpm check:gorsel-logo-vektor
 *
 * Fikstürler (arhaval.com aynasından, HLTV kaynaklı): MOUZ 484×512 tek renk; 1win 495×249 iki katman
 * (siyah çizgi + beyaz iç). İkisi de vektörde orijinalle eşleşmeli; 1win HD'ye yetmediği için
 * zorlamadan da vektöre çevrilmeli.
 */

import path from 'node:path';
import sharp from 'sharp';
import {
  KABUL_ORTALAMA, VEKTOR_OLCEK, hdGerekenGenislik, hdIcinYeterli, karsilastir, paletCikar, svgYaz, vektorlestir, type Rgba,
} from '../src/lib/gorsel/logo-vektor';
import { logoyuVektorlestir, opencvYukle, rgbaOku, svgCiz } from '../src/lib/gorsel/logo-vektor-node';

let passed = 0;
const failures: string[] = [];
function eq(name: string, actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) { passed += 1; return; }
  failures.push(`${name} — beklenen ${JSON.stringify(expected)}, gelen ${JSON.stringify(actual)}`);
}
function ok(name: string, kosul: boolean, ayrinti = '') {
  if (kosul) { passed += 1; return; }
  failures.push(`${name}${ayrinti ? ' — ' + ayrinti : ''}`);
}

const fikstur = (ad: string) => path.join(__dirname, 'fixtures', ad);

/** Sentetik RGBA: her piksel için renk(x, y) → [r, g, b, a]. */
function uret(W: number, H: number, renk: (x: number, y: number) => [number, number, number, number]): Rgba {
  const veri = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) veri.set(renk(x, y), (y * W + x) * 4);
  return { genislik: W, yukseklik: H, veri };
}
const png = async (g: Rgba) => sharp(Buffer.from(g.veri), { raw: { width: g.genislik, height: g.yukseklik, channels: 4 } }).png().toBuffer();

async function main() {
  // ── HD gereksinimi: kutu 190×120 / şerit 96×52, kaynak ≥ gösterim × 4 ──
  eq('kare logo 480 px ister', hdGerekenGenislik(500, 500), 480);
  eq('1win (495×249) 760 px ister', Math.round(hdGerekenGenislik(495, 249)), 760);
  eq('Nemiga 500×500 HD\'ye yeter', hdIcinYeterli(500, 500), true);
  eq('1win 495×249 HD\'ye yetmez', hdIcinYeterli(495, 249), false);
  eq('G2 256×256 HD\'ye yetmez', hdIcinYeterli(256, 256), false);

  // ── Palet ──
  const mouz = await rgbaOku(fikstur('logo-mouz-484.png'));
  const win = await rgbaOku(fikstur('logo-1win-495.png'));
  eq('MOUZ: tek renk, kırmızı', paletCikar(mouz), { duzRenkli: true, renkler: [[255, 0, 0]] });
  eq('1win: iki katman, siluet (dış kenar) siyah', paletCikar(win), { duzRenkli: true, renkler: [[0, 0, 0], [255, 255, 255]] });

  const gecis = uret(200, 200, (x) => [Math.round(x * 255 / 199), 40, 200, 255]);
  const gecisPalet = paletCikar(gecis);
  eq('renk geçişi düz renkli sayılmaz', gecisPalet.duzRenkli, false);
  ok('geçişin sebebi yazılır', /geçiş|renk/.test(gecisPalet.sebep ?? ''), gecisPalet.sebep);
  const seritler = uret(200, 200, (x) => [Math.floor(x / 4) * 5, 40, 200, 255]);
  const seritPalet = paletCikar(seritler);
  eq('50 tonlu basamaklı geçiş düz renkli sayılmaz', seritPalet.duzRenkli, false);
  ok('basamaklı geçişte sebep renk sayısı', /renk/.test(seritPalet.sebep ?? ''), seritPalet.sebep);
  const dama = uret(64, 64, (x, y) => ((x + y) % 2 ? [255, 255, 255, 255] : [0, 0, 0, 255]));
  eq('iç alanı olmayan (1 px dama) logo düz renkli sayılmaz', paletCikar(dama).duzRenkli, false);

  // ── Karşılaştırma ──
  eq('aynı görüntü: fark 0, kabul', karsilastir(mouz, mouz), { ortalama: 0, buyukFark: 0, murekkep: karsilastir(mouz, mouz).murekkep, kabul: true });
  const kayik = { ...win, veri: new Uint8Array(win.veri.length) };
  kayik.veri.set(win.veri.subarray(4 * 3)); // 3 piksel sola kaymış
  const kayikOlcum = karsilastir(win, kayik);
  eq('3 px kaymış logo reddedilir', kayikOlcum.kabul, false);
  ok('kayma büyük fark üretir', kayikOlcum.buyukFark > 0, String(kayikOlcum.buyukFark));
  const bos = uret(10, 10, () => [0, 0, 0, 0]);
  eq('boş görüntü kabul edilmez', karsilastir(bos, bos).kabul, false);
  let farkliBoyut = false;
  try { karsilastir(bos, uret(11, 10, () => [0, 0, 0, 0])); } catch { farkliBoyut = true; }
  eq('farklı boyut hata verir', farkliBoyut, true);

  // ── Vektör: MOUZ (tek renk) ve 1win (siyah çizgi + beyaz iç) orijinalle eşleşir ──
  const kararMouz = await logoyuVektorlestir(fikstur('logo-mouz-484.png'), { zorla: true });
  eq('MOUZ vektörü kabul', kararMouz.durum, 'kabul');
  if ('olcum' in kararMouz) {
    ok('MOUZ ortalama fark < 1', kararMouz.olcum.ortalama < KABUL_ORTALAMA, kararMouz.olcum.ortalama.toFixed(3));
    eq('MOUZ 128+ fark eden piksel yok', kararMouz.olcum.buyukFark, 0);
  }
  const kararWin = await logoyuVektorlestir(fikstur('logo-1win-495.png'));
  eq('1win zorlamadan vektöre çevrilir ve kabul edilir', kararWin.durum, 'kabul');
  if (kararWin.durum === 'kabul') {
    ok('1win ortalama fark < 1', kararWin.olcum.ortalama < KABUL_ORTALAMA, kararWin.olcum.ortalama.toFixed(3));
    eq('1win SVG\'si iki katman (siyah, sonra beyaz)', [...kararWin.svg.matchAll(/fill="(#[0-9a-f]{6})"/g)].map((m) => m[1]), ['#000000', '#ffffff']);
    // Kayıtlı vektör 8x boyutla yazılır: şablonun "logo kaynağı küçük" denetimi (naturalWidth) HD'de geçer.
    ok('SVG 8x boyutla yazılır', kararWin.svg.includes(`width="${495 * VEKTOR_OLCEK}" height="${249 * VEKTOR_OLCEK}"`) && kararWin.svg.includes('viewBox="0 0 495 249"'));
    const cizim = await svgCiz(kararWin.svg.replace(/width="\d+" height="\d+"/, 'width="495" height="249"'));
    eq('kaydedilen SVG orijinal boyutta yine eşleşir', karsilastir(win, cizim).kabul, true);
  }

  // ── HD'ye yeten logoya dokunulmaz; asla büyütülmez ──
  const buyuk = uret(600, 600, (x, y) => ((x - 300) ** 2 + (y - 300) ** 2 < 250 ** 2 ? [10, 20, 200, 255] : [0, 0, 0, 0]));
  eq('HD\'ye yeten logo vektörlenmez', (await logoyuVektorlestir(await png(buyuk))).durum, 'yeterli');
  eq('düz renkli olmayan küçük logo vektörlenmez', (await logoyuVektorlestir(await png(gecis))).durum, 'duz-degil');

  // ── Sentetik doğruluk: kenarı yumuşatılmış daire ve iki renkli halka ──
  const cv = await opencvYukle();
  const daireSvg = await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><circle cx="100" cy="100" r="80" fill="#0a7"/><circle cx="100" cy="100" r="40" fill="#fff"/></svg>')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const daire: Rgba = { genislik: 200, yukseklik: 200, veri: new Uint8Array(daireSvg.data) };
  const daPalet = paletCikar(daire);
  eq('halka: iki renk, dış renk önce', daPalet.renkler, [[0, 170, 119], [255, 255, 255]]);
  const daOlcum = karsilastir(daire, await svgCiz(svgYaz(vektorlestir(cv, daire, daPalet.renkler), 200, 200, 1)));
  ok('halka vektörü orijinalle eşleşir', daOlcum.kabul, `ortalama ${daOlcum.ortalama.toFixed(3)}, büyük ${daOlcum.buyukFark}`);

  // Fırça dokulu ince detay (gürültülü kenar) reddedilir: kenarı rastgele dişli daire.
  let tohum = 7;
  const rast = () => ((tohum = (tohum * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const disli = uret(200, 200, (x, y) => (Math.hypot(x - 100, y - 100) < 70 + (rast() < 0.5 ? 0 : 6) ? [200, 30, 30, 255] : [0, 0, 0, 0]));
  const diPalet = paletCikar(disli);
  const diOlcum = karsilastir(disli, await svgCiz(svgYaz(vektorlestir(cv, disli, diPalet.renkler), 200, 200, 1)));
  eq('piksel gürültülü kenar reddedilir', diOlcum.kabul, false);

  console.log(`${passed} geçti, ${failures.length} başarısız`);
  if (failures.length) { for (const f of failures) console.error('✗ ' + f); process.exit(1); }
}

main().catch((e: unknown) => { console.error(e); process.exit(1); });
