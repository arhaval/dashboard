/**
 * Dışarıdan veri kabulünün saf katmanı.
 *
 *   pnpm exec tsx scripts/check-ingest.ts
 *
 * Veritabanına dokunmaz. En kritik kural: EKSİK ALAN MEVCUT DEĞERİ EZMEZ.
 * Bu bozulursa Grok'un boş gönderdiği her alan panelde duran gerçek sayıyı
 * siler — ve kayıp sessiz olur, ekranda hata görünmez, sadece rakam boşalır.
 */

import {
  FOLLOWER_DROP_LIMIT,
  SPIKE_FACTOR,
  X_WEEKLY_KEYS,
  haberSchema,
  mergeMetrics,
  monthlySchema,
  sanityWarnings,
  weeklySchema,
  writtenKeys,
} from '../src/lib/ingest/x-stats';

let passed = 0;
const failures: string[] = [];

function check(name: string, condition: boolean, detail?: unknown) {
  if (condition) { passed += 1; return; }
  failures.push(detail === undefined ? name : `${name} — beklenmeyen: ${JSON.stringify(detail)}`);
}
function eq(name: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  check(name, ok, ok ? undefined : { actual, expected });
}

const mevcut = {
  followers_total: 6814, impressions: 114943, engagements: 3002,
  likes: 2113, replies: 61, reposts: 16, profile_visits: 748,
};

// ── 1. Eksik alan mevcut değeri EZMEZ ───────────────────────────────────────

eq('null gelen alan korunur',
  mergeMetrics(mevcut, { profile_visits: null }).profile_visits, 748);
eq('hiç gelmeyen alan korunur',
  mergeMetrics(mevcut, { likes: 2200 }).profile_visits, 748);
eq('gelen alan yazılır',
  mergeMetrics(mevcut, { likes: 2200 }).likes, 2200);
eq('sıfır geçerli bir değerdir, ezme sayılmaz',
  mergeMetrics(mevcut, { reposts: 0 }).reposts, 0);
eq('boş gövde hiçbir şeyi bozmaz', mergeMetrics(mevcut, {}), mevcut);
eq('mevcut yoksa gelen yazılır',
  mergeMetrics(null, { likes: 5 }), { likes: 5 });
eq('mevcut yok + null gelirse boş kalır', mergeMetrics(null, { likes: null }), {});

// ── 2. Hangi alanlar yazıldı ────────────────────────────────────────────────

eq('yalnızca gerçekten gelenler sayılır',
  writtenKeys({ likes: 10, profile_visits: null }), ['likes']);
eq('sıfır yazılmış sayılır', writtenKeys({ reposts: 0 }), ['reposts']);
eq('boş gövdede yazılan yok', writtenKeys({}), []);

// ── 3. Doğrulama ────────────────────────────────────────────────────────────

check('Pazartesi kabul edilir',
  weeklySchema.safeParse({ week_start: '2026-12-14', metrics: { likes: 1 } }).success, true);
check('Salı reddedilir',
  weeklySchema.safeParse({ week_start: '2026-12-15', metrics: { likes: 1 } }).success === false, true);
check('negatif sayaç reddedilir',
  weeklySchema.safeParse({ week_start: '2026-12-14', metrics: { likes: -1 } }).success === false, true);
check('ondalık reddedilir',
  weeklySchema.safeParse({ week_start: '2026-12-14', metrics: { likes: 1.5 } }).success === false, true);
check('null kabul edilir',
  weeklySchema.safeParse({ week_start: '2026-12-14', metrics: { profile_visits: null } }).success, true);
check('aylık YYYY-MM ister',
  monthlySchema.safeParse({ month: '2026-12', metrics: {} }).success, true);
check('aylık tam tarih reddeder',
  monthlySchema.safeParse({ month: '2026-12-01', metrics: {} }).success === false, true);

// ── 4. Mantık denetimi — engellemez, uyarır ─────────────────────────────────

eq('normal hafta uyarı vermez', sanityWarnings(mevcut, { likes: 2200 }), []);
check('takipçide büyük düşüş uyarır',
  sanityWarnings(mevcut, { followers_total: Math.floor(6814 * (1 - FOLLOWER_DROP_LIMIT)) - 1 }).length === 1,
  sanityWarnings(mevcut, { followers_total: 100 }));
eq('küçük düşüş uyarmaz (insanlar bırakır)',
  sanityWarnings(mevcut, { followers_total: 6800 }), []);
check('ani sıçrama uyarır',
  sanityWarnings(mevcut, { likes: 2113 * SPIKE_FACTOR + 1 }).length === 1,
  sanityWarnings(mevcut, { likes: 999999 }));
eq('mevcut kayıt yoksa uyarı olmaz', sanityWarnings(null, { followers_total: 1 }), []);

// ── 5. Haber ────────────────────────────────────────────────────────────────

check('geçerli haber kabul edilir',
  haberSchema.safeParse({ title: 'NAVI kadro değişikliği', source_url: 'https://hltv.org/x' }).success, true);
check('bağlantısız haber reddedilir',
  haberSchema.safeParse({ title: 'Başlık' }).success === false, true);
check('bozuk bağlantı reddedilir',
  haberSchema.safeParse({ title: 'Başlık', source_url: 'hltv' }).success === false, true);
check('kısa başlık reddedilir',
  haberSchema.safeParse({ title: 'ab', source_url: 'https://a.co' }).success === false, true);
eq('kategori varsayılanı CONTENT',
  haberSchema.parse({ title: 'Başlık', source_url: 'https://a.co' }).category, 'CONTENT');

// ── 6. Anahtar listesi sosyal modülle aynı kalmalı ──────────────────────────

eq('X metrik anahtarları', [...X_WEEKLY_KEYS], [
  'followers_total', 'impressions', 'engagements', 'likes', 'replies', 'reposts', 'profile_visits',
]);

// ── Sonuç ───────────────────────────────────────────────────────────────────

console.log(`\n${passed} kontrol geçti.`);
if (failures.length > 0) {
  console.error(`\n${failures.length} kontrol BAŞARISIZ:`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('Tümü başarılı ✓');
