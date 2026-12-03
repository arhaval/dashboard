/**
 * Büyüme hedefleri hesabının deterministik doğrulaması.
 *
 *   pnpm exec tsx scripts/check-growth-goals.ts
 *
 * Veritabanına dokunmaz. En kritik iki şey: birikimli metrikte yüzde ay
 * başından ölçülür (11.800/11.900 "%99" değildir) ve ay sonunda öneri
 * gelecek aya yapılır.
 */

import {
  ceilNice,
  daysLeftInMonth,
  evaluateGoals,
  planningMonth,
  shiftMonth,
  suggestGoals,
} from '../src/lib/growth-goals';
import type { SocialMonthlyMetrics } from '../src/types';

let passed = 0;
const failures: string[] = [];
function check(name: string, condition: boolean, detail?: unknown) {
  if (condition) { passed += 1; return; }
  failures.push(detail === undefined ? name : `${name} — beklenmeyen: ${JSON.stringify(detail)}`);
}

const m = (platform: string, fields: Record<string, number>) => ({ platform, ...fields }) as unknown as SocialMonthlyMetrics;

// tarih
check('ay kaydırma yıl geçişi', shiftMonth('2026-12', 1) === '2027-01' && shiftMonth('2026-01', -2) === '2025-11');
check('29 Kasım: 2 gün kaldı (bugün dahil)', daysLeftInMonth('2026-11-29') === 2);
check('ay sonu, hedef yok → gelecek ay', planningMonth('2026-11-29', false).month === '2026-12');
check('ay sonu, hedef var → bu ay', planningMonth('2026-11-29', true).month === '2026-11');
check('ay ortası → bu ay', planningMonth('2026-11-10', false).month === '2026-11');

// yuvarlama
check('ceilNice 122 → 130', ceilNice(122) === 130, ceilNice(122));
check('ceilNice 2.252.207 → 2.300.000', ceilNice(2_252_207) === 2_300_000, ceilNice(2_252_207));
check('ceilNice 7 → 7', ceilNice(7) === 7);

// birikimli: yüzde ay başından
const [ig] = evaluateGoals({
  today: '2026-11-15', month: '2026-11',
  goals: [{ platform: 'INSTAGRAM', metric_key: 'followers_total', target_value: 11900 }],
  metrics: [m('INSTAGRAM', { followers_total: 11800 })],
  previousMetrics: [m('INSTAGRAM', { followers_total: 11700 })],
});
check('birikimli ilerleme %50', Math.abs(ig.progress - 0.5) < 1e-9, ig.progress);
check('ayın yarısında %50 → yolunda', ig.state === 'onTrack', ig.state);
check('günde ihtiyaç: 100 / 16 gün → 7', ig.perDay === 7, ig.perDay);

// akış: sıfırdan, geride
const [yt] = evaluateGoals({
  today: '2026-11-20', month: '2026-11',
  goals: [{ platform: 'YOUTUBE', metric_key: 'video_views', target_value: 30000 }],
  metrics: [m('YOUTUBE', { video_views: 10000 })],
  previousMetrics: [m('YOUTUBE', { video_views: 24000 })],
});
check('akış ilerleme 1/3', Math.abs(yt.progress - 1 / 3) < 1e-9, yt.progress);
check('ayın 2/3ünde 1/3 → geride', yt.state === 'behind', yt.state);

// gelecek ay: veri yok, tempo çizgisi yok
const [next] = evaluateGoals({
  today: '2026-11-29', month: '2026-12',
  goals: [{ platform: 'YOUTUBE', metric_key: 'subscribers_total', target_value: 32100 }],
  metrics: [],
  previousMetrics: [m('YOUTUBE', { subscribers_total: 31800 })],
});
check('gelecek ay: veri yok', next.state === 'noData' && next.expected === 0, next);
check('gelecek ay: 300 / 31 gün → 10', next.perDay === 10, next.perDay);

// hedef tuttu
const [hit] = evaluateGoals({
  today: '2026-11-10', month: '2026-11',
  goals: [{ platform: 'X', metric_key: 'followers_total', target_value: 6500 }],
  metrics: [m('X', { followers_total: 6510 })], previousMetrics: [m('X', { followers_total: 6460 })],
});
check('hedef tuttu', hit.state === 'done' && hit.perDay === null, hit);

// öneri
const s = suggestGoals({
  reference: [m('INSTAGRAM', { followers_total: 11809, views: 905261 }), m('YOUTUBE', { subscribers_total: 31800 })],
  before: [m('INSTAGRAM', { followers_total: 11708, views: 2047461 }), m('YOUTUBE', { subscribers_total: 31600 })],
});
const find = (p: string, k: string) => s.find((x) => x.platform === p && x.metricKey === k);
check('IG takipçi: 101 artış ×1,2 → +130', find('INSTAGRAM', 'followers_total')?.target === 11809 + 130, find('INSTAGRAM', 'followers_total'));
check('YT abone: 200 ×1,2 → +240', find('YOUTUBE', 'subscribers_total')?.target === 32040, find('YOUTUBE', 'subscribers_total'));
check('IG izlenme: ortalama ×1,1 yukarı yuvarlı', find('INSTAGRAM', 'views')?.target === 1_700_000, find('INSTAGRAM', 'views'));
check('verisi olmayan platform önerilmez', !s.some((x) => x.platform === 'TWITCH'));

if (failures.length) {
  console.error(`✗ ${failures.length} hata, ${passed} geçti\n  - ${failures.join('\n  - ')}`);
  process.exit(1);
}
console.log(`✓ büyüme hedefleri: ${passed} kontrol geçti`);
