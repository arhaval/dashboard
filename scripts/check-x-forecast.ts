/** X Masası'nın öğrenen sıralaması (`src/lib/x-forecast.ts`). Uydurma tweet'lerle; veritabanına dokunmaz. */

import { cutoffsOf, firstPicks, forecastTweet, learn, lessons, levelOf, ratePosts, type RatedPost } from '../src/lib/x-forecast';
import type { TweetRow } from '../src/lib/x-desk';

let passed = 0;
const failures: string[] = [];
function eq(name: string, actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) passed += 1;
  else failures.push(`${name} — beklenmeyen: ${JSON.stringify(actual)}`);
}

const DAY = 86_400_000;
const START = Date.parse('2026-01-01T12:00:00Z');
const row = (day: number, text: string, impressions: number | null, post_type: TweetRow['post_type'] = 'normal') =>
  ({ text, impressions, post_type, posted_at: new Date(START + day * DAY).toISOString() }) as TweetRow;

// ZyWoo tutar, StarLadder tutmaz, kalanı ortalamadır.
const KINDS: [string, number][] = [['Yıldız oyuncu ZyWoo hakkında yeni gelişme', 4000], ['StarLadder organizasyonundan yeni gelişme', 400], ['Sahneden sıradan yeni gelişme', 1000]];
const rows = Array.from({ length: 330 }, (_, i) => row(i, KINDS[i % 3][0], KINDS[i % 3][1] + (i % 7)));
const now = START + 400 * DAY;
const posts: RatedPost[] = ratePosts(rows, now);

eq('ilk 30 gönderinin seviyesi yok, katı da yok', posts.length < rows.length && posts.length > 290, true);
eq('yanıt, çekiliş ve sayısız tweet girmez', ratePosts([...rows, row(340, 'yanıt', 9, 'reply'), row(341, 'Çekiliş! forma hediye', 9), row(342, 'ZyWoo', null)], now).length, posts.length);
eq('sayısı oturmamış tweet girmez', ratePosts([...rows, row(399, 'ZyWoo', 9)], now).length, posts.length);

const model = learn(posts)!;
const score = (t: string) => forecastTweet(t, model).score;
eq('az tweetle öğrenmez', learn(posts.slice(0, 50)), null);
eq('tutan > sıradan > tutmayan', score('ZyWoo konuştu') > score('Sahneden haber') && score('Sahneden haber') > score('StarLadder duyurdu'), true);
eq('bilinmeyen metnin puanı sıfır', score('tamamen bambaşka kelimelerden kurulu uzunca bir cümle burada durur; modelin hiç görmediği sözcüklerden oluşan örnek metin'), 0);
eq('gerekçe özel adı söyler', forecastTweet('ZyWoo konuştu', model).reasons.map((r) => [r.label, r.ratio > 2]), [['ZyWoo', true]]);
eq('isabet son 100 tweetten', model.accuracy.reduce((n, a) => n + a.count, 0), 100);
eq('isabet: üst hep tuttu, alt hiç tutmadı', [model.accuracy[0].worked > 90, model.accuracy[2].worked], [true, 0]);
eq('fark yoksa ders de yok', lessons(model).every((l) => l.ratio >= 1.2 || l.ratio <= 0.8), true);

const cut = cutoffsOf([1, 2, 3, 4, 5, 6]);
eq('seviye: üçte birler', [6, 5, 4, 3, 2, 1].map((s) => levelOf(s, cut)), ['strong', 'strong', 'medium', 'medium', 'weak', 'weak']);
eq('kıyas yoksa orta', levelOf(9, cutoffsOf([1])), 'medium');

const item = (id: string, hours: number, s: number, extra = {}) =>
  ({ id, createdAt: new Date(now - hours * 3_600_000).toISOString(), advice: 'AT', tweets: [] as unknown[], forecast: { level: 'strong' as const, score: s }, ...extra });
eq('önce bunlar: taze, atılmamış, bekle denmemiş; en çok üç', firstPicks([
  item('a', 1, 1), item('b', 2, 3), item('eski', 40, 9), item('bekle', 1, 9, { advice: 'BEKLE' }),
  item('atilmis', 1, 9, { tweets: [1] }), item('c', 3, 2), item('d', 3, 0.5), item('yok', 1, 9, { forecast: null }),
], now).map((n) => n.id), ['b', 'c', 'a']);

console.log(`\n${passed} kontrol geçti.`);
if (failures.length > 0) {
  console.error(`\n${failures.length} kontrol BAŞARISIZ:`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('Tümü başarılı ✓');
