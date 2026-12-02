/**
 * Görsel Stüdyosu: maç sonucu şablonunun logo eşitleme ve HLTV filigranı kuralları. Şablonu sunucu
 * çiziminin AYNISIYLA (Playwright Chromium) açar, `CHECK.logoAgirlik`, `CHECK.filigran` ve uyarıları okur.
 * Ağa ve veritabanına dokunmaz; logolar scripts/fixtures/logolar ve gorsel/takimlar'dan.
 *
 *   pnpm check:gorsel-logo
 *
 * KURAL (gorsel/sablonlar/mac-sonucu.html):
 *  - Logo kaynağından büyük gösterilmez; SVG vektördür, bu denetime girmez.
 *  - İki logo aynı görsel ağırlıkta (zeminle ayrışan mürekkep × mürekkep kutusu); fark %5'i geçmez.
 *  - HLTV fotoğrafı (3:2) filigranı kadrajda yarım kalırsa uyarı (dosya inmez); tamamen içeride ya da
 *    tamamen dışarıdaysa geçer.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { bitenMacSchema, macSonucuVerisi, type BitenMac } from '../src/lib/gorsel/mac-sonucu';
import { gorselRenderService } from '../src/services/gorsel-render.service';

let passed = 0;
const failures: string[] = [];
function eq(name: string, actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) { passed += 1; return; }
  failures.push(`${name} — beklenen ${JSON.stringify(expected)}, gelen ${JSON.stringify(actual)}`);
}

type Agirlik = { agirlik: number; w: number; h: number }[];
type Denetim = { uyarilar?: string[]; logoAgirlik?: Agirlik; logoAgirlikBaslik?: Agirlik; filigran?: number };

const FIX = path.join(__dirname, 'fixtures');
const mac = (ad: string): BitenMac => {
  const j = JSON.parse(readFileSync(path.join(FIX, ad), 'utf8'));
  return bitenMacSchema.parse(j.maclar ? j.maclar[0] : j);
};
const dataUrl = (dosya: string, tur: string) => `data:${tur};base64,${readFileSync(path.join(FIX, 'logolar', dosya)).toString('base64')}`;
const FOTO = 'ortak/zemin/post-hd.png';

async function ciz(m: BitenMac, logolar: { takim: string; rakip: string }, sayfa: 'sonuc' | 'tablo', foto = FOTO, odak?: { x: number; y: number }): Promise<Denetim> {
  const d = macSonucuVerisi(m, foto, logolar, sayfa, odak);
  if (!d.ok) throw new Error(d.hatalar.join('; '));
  const { denetim } = await gorselRenderService.sayfaCiz('sablonlar/mac-sonucu.html', 'post', { ...d.veri, format: 'post', olcek: 2 });
  return denetim as Denetim;
}
const fark = (d: Denetim, alan: 'logoAgirlik' | 'logoAgirlikBaslik' = 'logoAgirlik') => {
  const [a, b] = (d[alan] ?? []).map((x) => x.agirlik);
  return a && b ? Math.abs(a - b) / Math.max(a, b) : 1;
};

async function main() {
  const maclar: [string, BitenMac, { takim: string; rakip: string }][] = [
    ['Aurora–1win', mac('biten-mac-aurora-1win.json'), { takim: 'takimlar/aurora/logo-renk.png', rakip: dataUrl('1win.svg', 'image/svg+xml') }],
    ['FUT–MOUZ', mac('biten-mac-fut-mouz.json'), { takim: 'takimlar/fut/logo-renk.png', rakip: dataUrl('mouz.svg', 'image/svg+xml') }],
    ['EF–FlyQuest', mac('biten-mac-ef-flyquest.json'), { takim: 'takimlar/ef/logo-renk.png', rakip: dataUrl('flyquest.png', 'image/png') }],
  ];
  for (const [ad, m, logolar] of maclar) {
    for (const sayfa of ['sonuc', 'tablo'] as const) {
      const d = await ciz(m, logolar, sayfa);
      eq(`${ad} ${sayfa}: iki logonun görsel ağırlık farkı ≤ %5 (${JSON.stringify(d.logoAgirlik)})`, fark(d) <= 0.05, true);
      if (sayfa === 'tablo') eq(`${ad} başlık: iki logonun görsel ağırlık farkı ≤ %5 (${JSON.stringify(d.logoAgirlikBaslik)})`, fark(d, 'logoAgirlikBaslik') <= 0.05, true);
    }
  }

  // Filigran: 3:2 fotoğraf (2574×1716) kapakta tam yükseklikte, yatayda 207 px kayar. Filigran x %2.5–14:
  // odak 0 → tamamen içeride, 1 → tamamen dışarıda, 0.5 → yarım (uyarı).
  const foto32 = `data:image/png;base64,${(await sharp({ create: { width: 2574, height: 1716, channels: 3, background: '#33475b' } }).png().toBuffer()).toString('base64')}`;
  const [aurora, , ] = maclar;
  const filigran = async (x: number) => ciz(aurora[1], aurora[2], 'sonuc', foto32, { x, y: 0.5 });
  const ic = await filigran(0), dis = await filigran(1), yarim = await filigran(0.5);
  const uyari = (d: Denetim) => d.uyarilar?.some((u) => u.startsWith('HLTV filigranı yarım')) ?? false;
  eq('filigran tamamen içeride geçer', [ic.filigran, uyari(ic)], [1, false]);
  eq('filigran tamamen dışarıda geçer', [dis.filigran, uyari(dis)], [0, false]);
  eq('filigran yarımsa uyarı', uyari(yarim) && (yarim.filigran ?? 0) > 0 && (yarim.filigran ?? 1) < 1, true);
  // 3:2 olmayan fotoğrafta (HD zemin 3:4) filigran denetimi çalışmaz.
  const zemin = await ciz(aurora[1], aurora[2], 'sonuc');
  eq('3:2 olmayan fotoğrafta filigran denetimi yok', [zemin.filigran, uyari(zemin)], [undefined, false]);

  // Logo büyütülmez: küçük PNG takılır; SVG vektördür, dosyada yazan genişlik küçük olsa da geçer.
  const kucukSvg = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><circle cx="32" cy="32" r="30" fill="#c0392b"/></svg>').toString('base64')}`;
  const kucukPng = `data:image/png;base64,${(await sharp({ create: { width: 256, height: 256, channels: 4, background: '#c0392b' } }).png().toBuffer()).toString('base64')}`;
  const kucuk = (d: Denetim) => d.uyarilar?.some((u) => u.startsWith('logo kaynağı küçük: 1WIN')) ?? false;
  eq('küçük SVG logo geçer', kucuk(await ciz(aurora[1], { ...aurora[2], rakip: kucukSvg }, 'sonuc')), false);
  eq('256 px PNG logo takılır', kucuk(await ciz(aurora[1], { ...aurora[2], rakip: kucukPng }, 'sonuc')), true);

  if (failures.length) { console.error(`✗ ${failures.length} hata, ${passed} geçti\n- ${failures.join('\n- ')}`); process.exit(1); }
  console.log(`✓ ${passed} kontrol geçti`);
  process.exit(0);
}

main().catch((e: unknown) => { console.error(e); process.exit(1); });
