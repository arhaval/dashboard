/** "Tutar mı?" kuralları (`src/lib/content-forecast.ts`). */

import {
  buildForecastModel, firstSentence, forecast, forecastAccuracy, type ForecastRow,
} from '../src/lib/content-forecast';

let passed = 0;
const failures: string[] = [];
function check(name: string, ok: boolean) {
  if (ok) { passed += 1; console.log(`✓ ${name}`); } else { failures.push(name); console.log(`✗ ${name}`); }
}

const NOW = Date.parse('2026-12-19T12:00:00Z');
const ago = (days: number) => new Date(NOW - days * 86_400_000).toISOString();
const filler = (n: number) => Array.from({ length: n }, (_, i) => `kelime${i}`).join(' ');

// 40 Reels: istatistik konusu tutuyor (3×), BBL tutmuyor (0,4×), kalanı ortada.
const rows: ForecastRow[] = [
  ...Array.from({ length: 8 }, (_, i) => ({ title: 'İstatistik', text: `HLTV rating verisi ${filler(40)}`, views: 30_000, publishedAt: ago(20 + i * 6) })),
  ...Array.from({ length: 8 }, (_, i) => ({ title: 'BBL', text: `BBL kadrosu ${filler(40)}`, views: 4_000, publishedAt: ago(23 + i * 6) })),
  ...Array.from({ length: 24 }, (_, i) => ({ title: 'Genel', text: `Genel konu ${filler(40)}`, views: 10_000, publishedAt: ago(70 + i * 10) })),
];
const model = buildForecastModel(rows, NOW)!;
check('model kurulur', model != null && model.sample === 40);
check('model: tutan konu katı', (model.topics.find((t) => t.key === 'istatistik')?.ratio ?? 0) >= 2);
check('model: tutmayan konu katı', (model.topics.find((t) => t.key === 'bbl')?.ratio ?? 9) < 0.8);
check('model: az veri → null', buildForecastModel(rows.slice(0, 10), NOW) === null);
check('model: yeni (14 gün altı) sayılmaz', buildForecastModel(rows.map((r) => ({ ...r, publishedAt: ago(3) })), NOW) === null);
check('model: reklam sayılmaz', buildForecastModel(rows.map((r) => ({ ...r, text: `${r.text} çekiliş` })), NOW) === null);

check('ilk cümle', firstSentence('Hiç duydunuz mu? Devamı burada.') === 'Hiç duydunuz mu?');

const goodText = 'XANTARES\'in HLTV rating tablosunda yıllardır neden hep zirvede kaldığını hiç düşündünüz mü? '
  + `2019 yılında 1.25 rating, 2020'de 1.21, 2021'de 1.18 ve 2023'te yine 1.20. ${filler(150)}`;
const good = forecast('İstatistik', goodText, model)!;
check('güçlü metin: Güçlü', good.level === 'strong');
check('güçlü metin: konu gerekçesi', good.reasons.some((r) => r.tone === 'good' && r.text.startsWith('Konu tutuyor')));
check('güçlü metin: merak gerekçesi', good.reasons.some((r) => r.text === 'Giriş merak açıyor'));

const newsText = `BBL yarın saat 19.00'da maçına çıkıyor. ${filler(60)}`;
const bad = forecast('BBL', newsText, model)!;
check('düz haber: Riskli', bad.level === 'risky');
check('düz haber: giriş gerekçesi', bad.reasons.some((r) => r.tone === 'bad' && r.text.startsWith('Giriş düz haber')));
check('düz haber: kısa metin gerekçesi', bad.reasons.some((r) => r.text.startsWith('Metin kısa')));
check('düz haber: tutmayan konu', bad.reasons.some((r) => r.text.startsWith('Konu tutmuyor')));
check('kısa metin → null', forecast('x', 'Çok kısa bir metin.', model) === null);

// İsabet: her Reels yalnız öncekilerle sınanır; ilk 30'u model kuramaz.
const acc = forecastAccuracy(rows, NOW);
check('isabet hesaplanır', acc != null && acc.tested > 0 && acc.tested < rows.length);
check('isabet: üç seviye', acc?.rows.map((r) => r.level).join() === 'strong,medium,risky');

console.log(`\n${passed} kontrol geçti.`);
if (failures.length > 0) {
  console.error(`\n${failures.length} kontrol BAŞARISIZ:`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('Tümü başarılı ✓');
