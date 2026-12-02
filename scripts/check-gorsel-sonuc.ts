/**
 * Görsel Stüdyosu: arhaval.com biten maç verisi → maç sonucu carousel verisi dönüşümünün
 * deterministik doğrulaması. Ağa ve veritabanına dokunmaz.
 *
 *   pnpm exec tsx scripts/check-gorsel-sonuc.ts
 *
 * Asıl sınanan şey postta YANLIŞ sayı çıkmaması: HLTV yazımı (ADR, KAST, swing, rating),
 * rating sırası, harita/seri tutarlılığı, büyük harf kuralı ve eksik veride postun kilitlenmesi.
 * Fikstür: EF 2-0 Lynn Vision, PGL Major Singapore 2026 Stage 2 (HLTV 2400603), HLTV'den birebir.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { beyazLogo, bicim, bitenMacOzeti, bitenMacSchema, kilitCumlesi, macSonucuVerisi, takimLogoKaynagi } from '../src/lib/gorsel/mac-sonucu';
import { gecenSure, sorunluLogolar, uyariCumlesi, uyariCumleleri } from '../src/lib/gorsel/uyari';
import { gorselRenderIstekSchema } from '../src/lib/validations/gorsel';

let passed = 0;
const failures: string[] = [];
function eq(name: string, actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) { passed += 1; return; }
  failures.push(`${name} — beklenen ${JSON.stringify(expected)}, gelen ${JSON.stringify(actual)}`);
}

const fikstur = bitenMacSchema.parse(JSON.parse(readFileSync(path.join(__dirname, 'fixtures/biten-mac-ef-lynn.json'), 'utf8')));
const FOTO = 'data:image/jpeg;base64,AAAA', LOGO = 'data:image/png;base64,AAAA';
const LOGOLAR = { takim: 'takimlar/ef/logo-renk.png', rakip: LOGO };

// HLTV yazımı
eq('adr bir ondalık', bicim.adr(115), '115.0');
eq('kast yüzde', bicim.kast(87.1), '87.1%');
eq('swing artı', bicim.swing(7.66), '+7.66%');
eq('swing eksi', bicim.swing(-0.66), '-0.66%');
eq('swing sıfır', bicim.swing(0.001), '0.00%');
eq('rating iki ondalık', bicim.rating(1.7), '1.70');

const d = macSonucuVerisi(fikstur, FOTO, LOGOLAR, 'tablo', { x: 0, y: 0.35 });
eq('dönüşüm geçer', d.ok, true);
if (d.ok) {
  const [ef, lv] = d.veri.takimlar;
  eq('takım adı İngilizce büyük harf (noktasız I)', ef.ad, 'ETERNAL FIRE');
  eq('rakip adı', lv.ad, 'LYNN VISION');
  eq('ilk satır', ef.oyuncular[0], { nick: 'Kvem', ulke: 'ua', kd: '30-17', adr: '115.0', kast: '87.1%', swing: '+7.66%', rating: '1.83' });
  eq('son satır', lv.oyuncular[4], { nick: 'EmiliaQAQ', ulke: 'cn', kd: '7-25', adr: '32.6', kast: '48.4%', swing: '-7.80%', rating: '0.35' });
  eq('haritalar', d.veri.haritalar, [{ ad: 'ANCIENT', skor: [13, 3] }, { ad: 'DUST2', skor: [13, 2] }]);
  eq('seri skoru', d.veri.skor, [2, 0]);
  eq('turnuva (Arhaval yazımı)', d.veri.turnuva, 'SINGAPUR MAJOR STAGE 2');
  eq('aşama + BO', d.veri.asama, '3. TUR · BO3');
  eq('odak', d.veri.odak, { x: 0, y: 0.35 });
}

// Eksik veride post kilitlenir
const eksik = { ...fikstur, eksikler: ['swing eksik'], hazir: false };
eq('eksik veri engeli', bitenMacOzeti(eksik).engeller.includes('swing eksik'), true);
const bozuk = { ...fikstur, takimlar: [{ ...fikstur.takimlar[0], oyuncular: fikstur.takimlar[0].oyuncular.slice(0, 4) }, fikstur.takimlar[1]] as typeof fikstur.takimlar };
eq('4 oyuncu reddedilir', macSonucuVerisi(bozuk, FOTO, LOGOLAR, 'tablo').ok, false);

// Logolar arhaval.com'dan: depoda renkli logo varsa o öncelikli (EF), yoksa maçtaki logoUrl.
eq('EF depodaki renkli logoyu kullanır', takimLogoKaynagi(fikstur), { tur: 'varlik', yol: 'takimlar/ef/logo-renk.png' });
eq('logolar şablona gider', d.ok && d.veri.takimlar.map((t) => t.logo), ['takimlar/ef/logo-renk.png', LOGO]);
eq('indirilen takım logosu da geçer', macSonucuVerisi(fikstur, FOTO, { takim: LOGO, rakip: LOGO }, 'sonuc').ok, true);
const yabanci = { ...fikstur, takimlar: [{ ...fikstur.takimlar[0], ad: 'Sangal', slug: 'sangal', logoUrl: 'https://x.supabase.co/sangal.png' }, fikstur.takimlar[1]] as typeof fikstur.takimlar };
eq('depoda logosu olmayan takım arhaval.com logosuyla açılır', bitenMacOzeti(yabanci).kilit, null);
eq('arhaval.com logo adresi', takimLogoKaynagi(yabanci), { tur: 'url', adres: 'https://x.supabase.co/sangal.png' });
const logosuz = { ...fikstur, takimlar: [{ ...yabanci.takimlar[0], logoUrl: null }, { ...fikstur.takimlar[1], logoUrl: null }] as typeof fikstur.takimlar };
eq('logo yoksa maç kilitlenmez (panelde yüklenir)', bitenMacOzeti(logosuz).kilit, null);
eq('logo yoksa kaynak yok', takimLogoKaynagi(logosuz), null);

// Elle düzeltme yalnız bu postu etkiler; yazım kuralı düzeltmeye de uygulanır
const duz = macSonucuVerisi(fikstur, FOTO, LOGOLAR, 'sonuc', undefined, { turnuva: 'PGL Major Singapore 2026', asama: 'swiss 4. tur', adlar: ['eternal fire', ''] });
eq('düzeltme geçer', duz.ok, true);
if (duz.ok) {
  eq('turnuva düzeltmesi Arhaval yazımıyla', duz.veri.turnuva, 'SINGAPUR MAJOR');
  eq('aşama düzeltmesi Türkçe büyük harf, Swiss noktasız', duz.veri.asama, 'SWISS 4. TUR');
  eq('takım adı düzeltmesi İngilizce büyük harf', duz.veri.takimlar[0].ad, 'ETERNAL FIRE');
  eq('boş düzeltme veriden gelir', duz.veri.takimlar[1].ad, 'LYNN VISION');
}
eq('düzeltme veriyi değiştirmez', fikstur.takimlar[0].ad, 'Eternal Fire');
eq('kilit: istatistik', kilitCumlesi(['swing eksik (tablo swing sütunsuz çıkar ya da beklenir)']), "İstatistikler HLTV'den henüz tam gelmedi; birazdan açılır.");
eq('kilit: skor önce', kilitCumlesi(['bazı oyuncuların bayrağı yok', 'harita skorları yok']), 'Skor bilgisi eksik; HLTV güncelleyince açılır.');
eq('açık maçta kilit yok', bitenMacOzeti(fikstur).kilit, null);

// Uyarılar ekibin diliyle; ham metin ayrıntıda kalır
eq('foto küçük', uyariCumlesi('fotoğraf kaynağından büyük gösteriliyor (en az 1080×858 gerekli)'), { cumle: 'Kapak fotoğrafı küçük, en az 1080×858 olmalı.', ayrinti: 'fotoğraf kaynağından büyük gösteriliyor (en az 1080×858 gerekli)' });
eq('logo küçük', uyariCumlesi('logo kaynağı küçük: LYNN VISION').cumle, 'LYNN VISION logosu küçük; daha büyük bir logo dosyası gerekli.');
eq('hiza', uyariCumlesi('hiza 3 turda oturmadı (kalan 0.60 px)').cumle, 'Hizalama tamamlanamadı; bir kez daha dene.');
eq('şema yolu', uyariCumlesi('takimlar.1.logo: Invalid input').cumle, 'Rakip logosu kullanılamıyor.');
eq('bilinmeyen uyarı ayrıntıda', uyariCumlesi('yeni bir şey'), { cumle: 'Şablon bir sorun buldu.', ayrinti: 'yeni bir şey' });
eq('aynı cümle tek satır', uyariCumleleri(['bayrak yok: cn.svg', 'bayrak yok: cn.svg']).length, 1);
// Zemine göre logo: şablona renkli + (varsa) depodaki beyaz sürüm gider; seçimi şablon ölçerek yapar
eq('EF beyaz sürümü depodan', beyazLogo(fikstur), { takim: 'takimlar/ef/logo.png', rakip: undefined });
const futSin = { ...fikstur, takimlar: [{ ...fikstur.takimlar[0], ad: 'FUT', slug: 'fut-2' }, { ...fikstur.takimlar[1], ad: 'SINNERS' }] as typeof fikstur.takimlar };
eq('FUT ve SINNERS beyaz sürümü', beyazLogo(futSin), { takim: 'takimlar/fut/logo.png', rakip: 'takimlar/sinners/logo.png' });
const futVeri = macSonucuVerisi(futSin, FOTO, { takim: 'takimlar/fut/logo-renk.png', rakip: LOGO }, 'tablo');
eq('beyaz sürüm şablon verisinde', futVeri.ok && futVeri.veri.takimlar.map((t) => t.logoBeyaz), ['takimlar/fut/logo.png', 'takimlar/sinners/logo.png']);
eq('kontrast uyarısı ekibin diliyle', uyariCumlesi('logo zeminde seçilmiyor: 1WIN (1.5:1, beyaz sürümü yok)').cumle, '1WIN logosu zeminde görünmüyor (1.5:1). Zemine uygun bir logo yükle.');

// Kapanış: carousel'ın 3. sayfası, veri yok (adlar yalnız dosya adı için)
eq('kapanış isteği geçer', gorselRenderIstekSchema.safeParse({ sablon: 'kapanis', cikti: 'post-hd', veri: { takimlar: ['ETERNAL FIRE', 'FLYQUEST'] } }).success, true);
eq('kapanış adsız da geçer', gorselRenderIstekSchema.safeParse({ sablon: 'kapanis', cikti: 'post', veri: {} }).success, true);
eq('kapanış hikâye çıkmaz', gorselRenderIstekSchema.safeParse({ sablon: 'kapanis', cikti: 'hikaye', veri: {} }).success, false);
eq('kapanış görsel uyarısı', uyariCumlesi('görsel açılamadı: TitanSeat').cumle, 'TitanSeat görseli açılamadı.');
// HD için küçük logo: hangi takımınki olduğu bulunur; ad yoksa ikisi de öne çıkar
eq('küçük rakip logosu', sorunluLogolar(['logo kaynağı küçük: FLYQUEST'], ['ETERNAL FIRE', 'FLYQUEST']), { 1: 'kucuk' });
eq('adsız küçük logo', sorunluLogolar(['logo kaynağı küçük: '], ['ETERNAL FIRE', 'FLYQUEST']), { 0: 'kucuk', 1: 'kucuk' });
eq('başka uyarı logo değil', sorunluLogolar(['harita kutuları taşıyor'], ['A', 'B']), {});
eq('zeminde görünmeyen logo', sorunluLogolar(['logo zeminde seçilmiyor: 1WIN (1.5:1, beyaz sürümü yok)'], ['FUT', '1WIN']), { 1: 'kontrast' });
eq('geçen süre', gecenSure('2026-11-29T08:40:00.000Z', Date.parse('2026-11-29T11:45:00.000Z')), '3 saat önce');
eq('geçen süre dk', gecenSure('2026-11-29T08:40:00.000Z', Date.parse('2026-11-29T08:52:00.000Z')), '12 dk önce');

if (failures.length) { console.error(`✗ ${failures.length} hata, ${passed} geçti\n- ${failures.join('\n- ')}`); process.exit(1); }
console.log(`✓ ${passed} kontrol geçti`);
