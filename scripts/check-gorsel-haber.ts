/**
 * Görsel Stüdyosu: haber postu şablonunun kuralları. Sunucu çiziminin AYNISIYLA (Playwright Chromium +
 * birleştirme + gren) çizer; ağa ve veritabanına dokunmaz.
 *
 *   pnpm check:gorsel-haber            → denetimler
 *   pnpm check:gorsel-haber -- --kaydet <klasor>   → örnek postu PNG olarak da yazar
 *
 * KURAL (gorsel/sablonlar/haber.html, 8 Ara 2026): başlık tek satır (sığmazsa punto küçülür, en küçükte de
 * sığmazsa uyarı), açıklama en çok 2 satır, fotoğraf kaynağından büyütülmez, fontta olmayan karakter uyarı,
 * gren sabit tohumlu (aynı veri → aynı dosya).
 */

import { promises as fs, readFileSync } from 'node:fs';
import path from 'node:path';
import { gorselRenderIstekSchema } from '../src/lib/validations/gorsel';
import { gorselRenderService } from '../src/services/gorsel-render.service';

let passed = 0;
const failures: string[] = [];
function eq(name: string, actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) { passed += 1; return; }
  failures.push(`${name} — beklenen ${JSON.stringify(expected)}, gelen ${JSON.stringify(actual)}`);
}

type Denetim = { uyarilar?: string[]; baslikPx?: number; aciklamaSatir?: number };
const FOTO = `data:image/jpeg;base64,${readFileSync(path.join(__dirname, 'fixtures/altin/kapak.jpg')).toString('base64')}`;
const ORNEK = { baslik: 'AURORA PLAYOFF BİLETİNİ ALDI!', aciklama: "Aurora, Singapur Major'ın İsviçre aşamasında Falcons'u 2-1 yenerek playoff'a kalan ilk Türk takımı oldu.", foto: FOTO, odak: { x: 0.5, y: 0.5 } };

async function denetim(veri: Record<string, unknown>): Promise<Denetim> {
  const { denetim: d } = await gorselRenderService.sayfaCiz('sablonlar/haber.html', 'post', { ...veri, format: 'post', olcek: 1 });
  return d as Denetim;
}
const var_ = (d: Denetim, on: string) => d.uyarilar?.some((u) => u.startsWith(on)) ?? false;

async function main() {
  const kaydet = process.argv.indexOf('--kaydet');
  const normal = await denetim(ORNEK);
  eq('örnek haber uyarısız', normal.uyarilar, []);
  eq('örnek açıklama 2 satır içinde', (normal.aciklamaSatir ?? 9) <= 2, true);

  const uzun = await denetim({ ...ORNEK, baslik: 'ETERNAL FIRE VE AURORA AYNI GÜN PLAYOFF BİLETİNİ ALDI VE TARİH YAZDI!' });
  eq('çok uzun başlık uyarı', var_(uzun, 'başlık tek satıra sığmıyor'), true);
  const orta = await denetim({ ...ORNEK, baslik: 'AURORA MAJOR PLAYOFF BİLETİNİ ALDI!' });
  eq('uzunca başlık küçülerek sığar', [var_(orta, 'başlık'), (orta.baslikPx ?? 99) < 92], [false, true]);

  const ucSatir = await denetim({ ...ORNEK, aciklama: ORNEK.aciklama + ' Takım yarın çeyrek finalde Vitality ile karşılaşacak ve bilet satışları başladı.' });
  eq('2 satırı geçen açıklama uyarı', [var_(ucSatir, 'açıklama '), (ucSatir.aciklamaSatir ?? 0) > 2], [true, true]);

  const kucuk = await denetim({ ...ORNEK, baslik: 'Falcons duyurdu!' });
  eq('küçük harfli başlık teslim edilmez', var_(kucuk, 'başlık büyük harf'), true);
  const ingilizce = await denetim({ ...ORNEK, baslik: 'KARRIGAN VE KYOUSUKE YEDEKTE' });
  eq('İngilizce adlı büyük harf başlık geçer', var_(ingilizce, 'başlık büyük harf'), false);
  const kiril = await denetim({ ...ORNEK, baslik: 'DИМА KAZANDI!' });
  eq('Kiril karakter uyarı', var_(kiril, 'fontta olmayan karakter: И'), true);

  // Sunucu teslimi: 2x çizim → 1080 küçültme → gren; aynı veri iki kez aynı dosyayı verir.
  const istek = gorselRenderIstekSchema.parse({ sablon: 'haber', cikti: 'post', veri: ORNEK });
  const [a, b] = await Promise.all([gorselRenderService.render(istek), gorselRenderService.render(istek)]);
  eq('teslim edildi', [a.ok, b.ok], [true, true]);
  if (a.ok && b.ok) {
    eq('gren sabit tohumlu (birebir aynı)', Buffer.compare(a.png, b.png), 0);
    eq('dosya adı', a.dosyaAdi.startsWith('Haber-AURORA-PLAYOFF') && a.dosyaAdi.endsWith('-instagram-1080x1440.png'), true);
    // YouTube gönderisi: aynı çizimin y=45–1395 kesimi, 1080×1350.
    eq('YouTube dosyası var', Boolean(a.youtube), true);
    if (a.youtube) {
      const { default: sharp } = await import('sharp');
      const yt = await sharp(a.youtube.png).metadata();
      eq('YouTube boyu 1080×1350', [yt.width, yt.height], [1080, 1350]);
      eq('YouTube dosya adı', a.youtube.dosyaAdi.endsWith('-youtube-1080x1350.png'), true);
      const bant = await sharp(a.png).extract({ left: 0, top: 45, width: 1080, height: 1350 }).raw().toBuffer();
      eq('YouTube aynı çizimden kesim', Buffer.compare(bant, await sharp(a.youtube.png).raw().toBuffer()), 0);
    }
    if (kaydet > 0) {
      const klasor = process.argv[kaydet + 1];
      await fs.mkdir(klasor, { recursive: true });
      await fs.writeFile(path.join(klasor, a.dosyaAdi), a.png);
      console.log(path.join(klasor, a.dosyaAdi));
      if (a.youtube) {
        await fs.writeFile(path.join(klasor, a.youtube.dosyaAdi), a.youtube.png);
        console.log(path.join(klasor, a.youtube.dosyaAdi));
      }
    }
  }

  // YouTube güvenli alanı: A, başlık, açıklama, sponsor kesimin içinde, kenara ≥ 20 px (HD'de 40).
  const alan = (normal as Denetim & { guvenliAlan?: Record<string, Record<string, number>> }).guvenliAlan ?? {};
  eq(`öğeler YouTube güvenli alanında (${JSON.stringify(alan)})`, Object.keys(alan).length === 4 && Object.values(alan).every((o) => Math.min(...Object.values(o)) >= 20), true);
  const kok = path.join(__dirname, '..', 'gorsel', 'sablonlar');
  const kaynak = await fs.readFile(path.join(kok, 'haber.html'), 'utf8');
  const tasma = kaynak.replace('#sponsor{left:415px;top:1298px;', '#sponsor{left:415px;top:1318px;');
  eq('taşma testi şablonu buldu', tasma !== kaynak, true);
  await fs.writeFile(path.join(kok, '_test-yt-haber.html'), tasma);
  try {
    const { denetim: t } = await gorselRenderService.sayfaCiz('sablonlar/_test-yt-haber.html', 'post', { ...ORNEK, format: 'post', olcek: 1 });
    eq('kenara taşan sponsor uyarı', ((t as Denetim).uyarilar ?? []).includes('YouTube güvenli alanı dışında: sponsor'), true);
  } finally { await fs.rm(path.join(kok, '_test-yt-haber.html'), { force: true }); }

  // Eğik başlığın ilk harfi kutunun solundan taşmaz (taşarsa kesiliyordu: AURORA'nın A'sı).
  eq('başlık sola taşmaz', (normal as Denetim & { baslikSolTasma?: number }).baslikSolTasma, 0);

  if (failures.length) { console.error(`✗ ${failures.length} hata, ${passed} geçti\n- ${failures.join('\n- ')}`); process.exit(1); }
  console.log(`✓ ${passed} kontrol geçti`);
  process.exit(0);
}

main().catch((e: unknown) => { console.error(e); process.exit(1); });
