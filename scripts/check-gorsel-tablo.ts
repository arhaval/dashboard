/**
 * Görsel Stüdyosu: maç sonucu 2. sayfa (istatistik tablosu) kuralları. Şablonu sunucu çiziminin AYNISIYLA
 * (Playwright Chromium) açar, `CHECK.tablo` ve uyarıları okur. Ağa ve veritabanına dokunmaz.
 *
 *   pnpm check:gorsel-tablo
 *
 * KURAL (gorsel/sablonlar/mac-sonucu.html):
 *  - Uzun nick sütunu genişletmez; yazı 30 px'ten 1'er px küçülür (en az 24 px), yine sığmazsa uyarı.
 *  - Her satırın sütun çizgileri başlık satırıyla aynı x'te; değilse uyarı.
 *  - Swing (HLTV): |swing| < 1.00% nötr, 1.00% ve üstü işaretine göre yeşil/kırmızı.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { bitenMacSchema, macSonucuVerisi, type BitenMac } from '../src/lib/gorsel/mac-sonucu';
import { gorselRenderService } from '../src/services/gorsel-render.service';

let passed = 0;
const failures: string[] = [];
function eq(name: string, actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) { passed += 1; return; }
  failures.push(`${name} — beklenen ${JSON.stringify(expected)}, gelen ${JSON.stringify(actual)}`);
}

type Satir = { nick: string; nickPx: number; swing: string; swingRenk: 'yesil' | 'kirmizi' | 'notr' };
type Denetim = { uyarilar?: string[]; tablo?: Satir[] };

const oku = (ad: string) => bitenMacSchema.parse(JSON.parse(readFileSync(path.join(__dirname, 'fixtures', ad), 'utf8')));
const fikstur = oku('biten-mac-ef-lynn.json');
// Aurora 0-2 1win (2 Ara 2026), arhaval.com yanıtı olduğu gibi.
const aurora1win = oku('biten-mac-aurora-1win.json');
type Oyuncu = BitenMac['takimlar'][number]['oyuncular'][number];

async function ciz(rakipOyuncular: Oyuncu[] | null, kaynak: BitenMac = fikstur): Promise<Denetim> {
  const mac = rakipOyuncular ? { ...kaynak, takimlar: [kaynak.takimlar[0], { ...kaynak.takimlar[1], oyuncular: rakipOyuncular }] as typeof kaynak.takimlar } : kaynak;
  const d = macSonucuVerisi(mac, 'ortak/zemin/post-hd.png', { takim: 'takimlar/ef/logo-renk.png', rakip: 'takimlar/bbl/logo-renk.png' }, 'tablo');
  if (!d.ok) throw new Error(d.hatalar.join('; '));
  const { denetim } = await gorselRenderService.sayfaCiz('sablonlar/mac-sonucu.html', 'post', { ...d.veri, format: 'post', olcek: 2 });
  return denetim as Denetim;
}
// KAST 100: veri kilidi (KAST × R / 100 tam sayı) her seride tutar.
const oyuncu = (nick: string, swing: number, rating: number): Oyuncu => ({ nick, ulke: 'ru', k: 40, d: 35, adr: 75.5, kast: 100, swing, rating });
const satir = (d: Denetim, nick: string) => d.tablo?.find((s) => s.nick === nick);

async function main() {
  // Gerçek maç: eski düzende (ilk sütun 1fr) BELCHONOKK kendi satırının sütunlarını ~3 px sağa itiyordu.
  const gercek = await ciz(null, aurora1win);
  eq('Aurora–1win sütun çizgileri kaymıyor', gercek.uyarilar?.filter((u) => u.startsWith('sütun çizgisi')), []);
  eq('Aurora–1win sığmayan yazı yok', gercek.uyarilar?.filter((u) => u.startsWith('sığmayan yazı')), []);
  const bel = satir(gercek, 'BELCHONOKK')?.nickPx ?? 0;
  eq('BELCHONOKK yazısı 24–30 px', bel >= 24 && bel <= 30, true);
  eq('swing −0.79 nötr (XANTARES)', satir(gercek, 'XANTARES')?.swingRenk, 'notr');
  eq('swing +0.46 nötr (Ax1Le)', satir(gercek, 'Ax1Le')?.swingRenk, 'notr');
  eq('swing +1.23 yeşil (Wicadia)', satir(gercek, 'Wicadia')?.swingRenk, 'yesil');
  eq('swing −1.45 kırmızı (kyxsan)', satir(gercek, 'kyxsan')?.swingRenk, 'kirmizi');

  // Eşiğin iki yanı: −0.93 nötr, −1.07 kırmızı, tam 1.00 renkli.
  const d = await ciz([
    oyuncu('ArtFr0st', 1.0, 1.41),
    oyuncu('BELCHONOKK', -0.79, 1.21),
    oyuncu('Ax1Le', 0.46, 1.09),
    oyuncu('nafany', -0.93, 0.94),
    oyuncu('fame', -1.07, 0.87),
  ]);
  eq('swing −0.93 nötr', satir(d, 'nafany')?.swingRenk, 'notr');
  eq('swing −1.07 kırmızı', satir(d, 'fame')?.swingRenk, 'kirmizi');
  eq('swing +1.00 yeşil', satir(d, 'ArtFr0st')?.swingRenk, 'yesil');
  eq('kısa nick 30 px kalır', satir(d, 'fame')?.nickPx, 30);

  // 24 px'te de sığmayan nick: uyarı verir, sütunlar yine kaymaz.
  const uzun = await ciz([
    oyuncu('WWWWWWWWWWWWWWWWWWWW', 1.5, 1.3), oyuncu('b', 0, 1.2), oyuncu('c', 0, 1.1), oyuncu('d', 0, 1.0), oyuncu('e', 0, 0.9),
  ]);
  eq('çok uzun nick uyarı verir', uzun.uyarilar?.some((u) => u.startsWith('sığmayan yazı: WWWW')), true);
  eq('çok uzun nick 24 px', satir(uzun, 'WWWWWWWWWWWWWWWWWWWW')?.nickPx, 24);
  eq('çok uzun nickte de sütunlar kaymaz', uzun.uyarilar?.filter((u) => u.startsWith('sütun çizgisi')), []);

  if (failures.length) { console.error(`✗ ${failures.length} hata, ${passed} geçti\n- ${failures.join('\n- ')}`); process.exit(1); }
  console.log(`✓ ${passed} kontrol geçti`);
  process.exit(0);
}

main().catch((e: unknown) => { console.error(e); process.exit(1); });
