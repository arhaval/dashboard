/**
 * Haftalık sosyal medya katmanının deterministik doğrulaması.
 *
 *   pnpm exec tsx scripts/check-social-weekly.ts
 *
 * Veritabanına dokunmaz. En kritik şey hafta sınırı: bir gün kayarsa
 * Instagram/YouTube sayıları komşu haftaya karışır.
 */

import {
  entryWeek,
  streamTotals,
  isWeekComplete,
  lastCompleteWeek,
  valuesSchema,
  weekCompleteness,
  weekLabel,
  weekUnixRange,
} from '../src/lib/social-weekly';

let passed = 0;
const failures: string[] = [];
function check(name: string, condition: boolean, detail?: unknown) {
  if (condition) { passed += 1; return; }
  failures.push(detail === undefined ? name : `${name} — beklenmeyen: ${JSON.stringify(detail)}`);
}

// hafta
const mon = lastCompleteWeek('2026-11-30'); // Pazartesi
check('Pazartesi: dünkü Pazar biten hafta', mon.start === '2026-11-23' && mon.end === '2026-11-29', mon);
const sun = lastCompleteWeek('2026-11-29'); // Pazar — hafta henüz bitmedi
check('Pazar: bir önceki tam hafta', sun.start === '2026-11-16' && sun.end === '2026-11-22', sun);
const wed = lastCompleteWeek('2026-12-02');
check('Çarşamba: geçen hafta', wed.start === '2026-11-23', wed);
const yil = lastCompleteWeek('2027-01-04');
check('yıl geçişi', yil.start === '2026-12-28' && yil.end === '2027-01-03', yil);

// Unix aralığı: Pazartesi 00:00 TR = Pazar 21:00 UTC
const r = weekUnixRange(mon);
check('başlangıç TR gece yarısı', new Date(r.since * 1000).toISOString() === '2026-11-22T21:00:00.000Z', new Date(r.since * 1000).toISOString());
check('bitiş ertesi Pazartesi 00:00 TR', new Date(r.until * 1000).toISOString() === '2026-11-29T21:00:00.000Z', new Date(r.until * 1000).toISOString());
check('7 gün', r.until - r.since === 7 * 86400);

// etiket
check('aynı ay etiketi', weekLabel(mon) === '23–29 Kas', weekLabel(mon));
check('ay geçişi etiketi', weekLabel({ start: '2026-11-30', end: '2026-12-06' }).includes('Kas') && weekLabel({ start: '2026-11-30', end: '2026-12-06' }).includes('Ara'), weekLabel({ start: '2026-11-30', end: '2026-12-06' }));

// doğrulama
check('bilinen anahtar geçer', valuesSchema('TIKTOK').safeParse({ views: 100, likes: 5 }).success);
check('bilinmeyen anahtar reddedilir', !valuesSchema('TIKTOK').safeParse({ impressions: 100 }).success);
check('negatif reddedilir', !valuesSchema('X').safeParse({ likes: -1 }).success);
check('ondalık reddedilir', !valuesSchema('X').safeParse({ likes: 1.5 }).success);
check('boş reddedilir', !valuesSchema('X').safeParse({}).success);

// tamamlanma
const empty = weekCompleteness([]);
check('boş hafta tamamlanmamış', !isWeekComplete(empty));
check('TikTok tamamen tarayıcı', empty.find((s) => s.platform === 'TIKTOK')!.missingApi.length === 0);
check('takipçi API, izleyici tarayıcı (Twitch API, Kick tarayıcı)',
  empty.find((s) => s.platform === 'TWITCH')!.missingApi.join() === 'followers_total'
  && empty.find((s) => s.platform === 'KICK')!.missingBrowser.includes('avg_viewers'));
check('isteğe bağlı alan eksik sayılmaz', !empty.find((s) => s.platform === 'KICK')!.missingBrowser.includes('live_views'));
check('duraklatılmış platformun tarayıcı alanı eksik sayılmaz', empty.find((s) => s.platform === 'TWITCH')!.missingBrowser.length === 0);
check('duraklatılmış platformun API alanı yine eksik sayılır', empty.find((s) => s.platform === 'TWITCH')!.missingApi.includes('followers_total'));

// elle giriş haftası
const sunday = entryWeek('2026-12-20');
check('Pazar: içinde bulunulan hafta', sunday.start === '2026-12-14' && sunday.end === '2026-12-20', sunday);
const monday = entryWeek('2026-12-21');
check('Pazartesi: biten hafta', monday.start === '2026-12-14', monday);
const midweek = entryWeek('2026-12-17');
check('Çarşamba: biten son hafta', midweek.start === '2026-12-07', midweek);

// Kick yayın listesi
const totals = streamTotals([
  { minutes: 300, avgViewers: 400, peakViewers: 900 },
  { minutes: 100, avgViewers: 200, peakViewers: 500 },
  { minutes: 0.2, avgViewers: 3, peakViewers: 5000 },
]);
check('deneme yayını sayılmaz', totals.stream_count === 2, totals);
check('süre toplanır', totals.stream_minutes === 400, totals);
check('ortalama süreyle ağırlıklı', totals.avg_viewers === 350, totals);
check('zirve denemeden gelmez', totals.peak_viewers === 900, totals);
check('yayın yoksa sıfır', JSON.stringify(streamTotals([])) === '{"stream_count":0,"stream_minutes":0,"avg_viewers":0,"peak_viewers":0}');

if (failures.length) {
  console.error(`✗ ${failures.length} hata, ${passed} geçti\n  - ${failures.join('\n  - ')}`);
  process.exit(1);
}
console.log(`✓ haftalık sosyal: ${passed} kontrol geçti`);
