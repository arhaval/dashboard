/**
 * Grok'un gerekçedeki sayılarının kendi verimizle doğrulanması.
 *
 *   pnpm exec tsx scripts/check-x-benchmarks.ts
 *
 * Veritabanına dokunmaz. İki kural en kritik:
 *   1. SAHTE DOĞRULAMA OLMAZ. "2026" gibi yıl sayıları ölçüte %10 içinde denk
 *      gelebiliyor; ayraçsız sayı hiç okunmaz.
 *   2. Eşleşmeyen sayı "yanlış" sayılmaz, sessizce geçilir. Grok'un tanımı
 *      bizimkinden farklı olabilir.
 */

import {
  MIN_SAMPLE,
  TOLERANCE,
  buildBenchmarks,
  verifyClaims,
  type BenchmarkInput,
} from '../src/lib/x-benchmarks';

let passed = 0;
const failures: string[] = [];

function check(name: string, condition: boolean, detail?: unknown) {
  if (condition) { passed += 1; return; }
  failures.push(detail === undefined ? name : `${name} — beklenmeyen: ${JSON.stringify(detail)}`);
}
function eq(name: string, actual: unknown, expected: unknown) {
  check(name, JSON.stringify(actual) === JSON.stringify(expected), actual);
}

function tw(over: Partial<BenchmarkInput> = {}): BenchmarkInput {
  return { text: 'sıradan tweet', impressions: 1000, has_media: false, post_type: 'normal', ...over };
}

// Soru içeren 20 tweet (medyan 4000), soru içermeyen 20 tweet (medyan 2000).
const veri: BenchmarkInput[] = [
  ...Array.from({ length: 20 }, () => tw({ text: 'bu bir soru mu?', impressions: 4000 })),
  ...Array.from({ length: 20 }, () => tw({ text: 'düz bir cümle', impressions: 2000 })),
  // Yanıtlar havuza karışmamalı: çok düşük gösterimle medyanı aşağı çekerler.
  ...Array.from({ length: 30 }, () => tw({ post_type: 'reply', impressions: 50 })),
];

const olcutler = buildBenchmarks(veri);

// ── 1. Ölçütler ─────────────────────────────────────────────────────────────

const bul = (k: string) => olcutler.find((b) => b.key === k);
eq('soru içeren medyanı', bul('question')?.median, 4000);
eq('soru içermeyen medyanı', bul('no-question')?.median, 2000);
eq('soru içeren sayısı', bul('question')?.count, 20);
// Yanıtlar dışarıda: olsaydı tüm tweet medyanı 50'lere düşerdi.
eq('tüm tweet medyanı yanıtsız', bul('all')?.median, 3000);
eq('tüm tweet sayısı', bul('all')?.count, 40);

// Az örnekli grup ölçüt olmaz.
const az = buildBenchmarks([
  ...Array.from({ length: MIN_SAMPLE }, () => tw({ impressions: 1000 })),
  ...Array.from({ length: MIN_SAMPLE - 1 }, () => tw({ text: 'soru?', impressions: 9000 })),
]);
check('az örnekli grup çıkmaz', !az.some((b) => b.key === 'question'), az.map((b) => b.key));
check('yeterli grup çıkar', az.some((b) => b.key === 'all'), az.map((b) => b.key));

eq('eşik', TOLERANCE, 0.1);
eq('en az örnek', MIN_SAMPLE, 10);

// ── 2. EN KRİTİK: sahte doğrulama olmaz ─────────────────────────────────────
//
// "2026" yıl sayısı; tüm tweet medyanı 3000'e %10'dan uzak ama 2000'lik
// ölçüte yakın. Ayraçsız sayı hiç okunmamalı.

eq('yıl sayısı okunmaz', verifyClaims('2026 yılında 1950 tweet atıldı', olcutler), []);
eq('ayraçsız sayı okunmaz', verifyClaims('medyan 4000 görüntülenme', olcutler), []);

// ── 3. Tutan sayı işaretlenir ───────────────────────────────────────────────

const esles = verifyClaims('soru ile biten gönderiler 3.915 medyana ulaşıyor', olcutler);
eq('bir eşleşme', esles.length, 1);
eq('yazıldığı hâli', esles[0]?.text, '3.915');
eq('sayısal değeri', esles[0]?.value, 3915);
eq('hangi ölçüt', esles[0]?.benchmark.key, 'question');
check('sapma eşiğin altında', (esles[0]?.drift ?? 1) <= TOLERANCE, esles[0]?.drift);

// En yakın ölçüt seçilir.
const yakin = verifyClaims('2.100 medyan', olcutler);
eq('en yakın ölçüt', yakin[0]?.benchmark.key, 'no-question');

// ── 4. Eşleşmeyen sayı sessizce geçilir ─────────────────────────────────────
//
// "Yanlış" demiyoruz: Grok'un tanımı bizimkinden farklı olabilir.

eq('uzak sayı işaretlenmez', verifyClaims('12.500 görüntülenme', olcutler), []);
const karisik = verifyClaims('3.915 tuttu ama 12.500 tutmadı', olcutler);
eq('yalnız tutan döner', karisik.length, 1);
eq('tutan hangisi', karisik[0]?.text, '3.915');

// Aynı sayı iki kez geçerse bir kez işaretlenir.
eq('mükerrer sayı tekilleşir', verifyClaims('3.915 ve yine 3.915', olcutler).length, 1);

// Ölçüt yoksa hiçbir şey doğrulanmaz.
eq('ölçütsüz doğrulama yok', verifyClaims('3.915', []), []);
eq('boş metin', verifyClaims('', olcutler), []);

// ── Sonuç ───────────────────────────────────────────────────────────────────

console.log(`\n${passed} kontrol geçti.`);
if (failures.length > 0) {
  console.error(`\n${failures.length} kontrol BAŞARISIZ:`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('Tümü başarılı ✓');
