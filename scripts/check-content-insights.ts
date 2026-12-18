/** İçerik giriş/kurgu ölçüleri kurallarının testi: src/lib/content-insights.ts */
import { igInsightColumns, ytInsightColumns, pickDue, REFRESH_DAYS, isIgInsightKind, openingLine, pickTranscribeDue, hookEvidence, scriptEvidence, mp4DurationSeconds, retentionCurve, retentionAt } from '../src/lib/content-insights';

let failed = 0;
function check(name: string, ok: boolean) {
  if (!ok) failed++;
  process.stdout.write(`${ok ? '✓' : '✗'} ${name}\n`);
}

const ig = igInsightColumns({ reach: 13097, saved: 37, shares: 24, ig_reels_avg_watch_time: 23428, ig_reels_video_view_total_time: 316699734, reels_skip_rate: 39.2 });
check('IG toplam izlenme süresi sn', ig.total_watch_seconds === 316700);
check('IG takip ve profil (gönderi)', igInsightColumns({ follows: 3, profile_visits: 55 }).follows === 3 && igInsightColumns({ profile_visits: 55 }).profile_visits === 55);
check('IG izlenme süresi ms → sn', ig.avg_watch_seconds === 23.4);
check('IG saved → saves', ig.saves === 37);
check('IG skip rate aynen', ig.skip_rate === 39.2);
const post = igInsightColumns({ reach: 10, saved: 0 });
check('gönderide süre yok → null, 0 değil', post.avg_watch_seconds === null && post.skip_rate === null);
check('gerçek 0 korunur', post.saves === 0);

const yt = ytInsightColumns({ averageViewDuration: 41, averageViewPercentage: 72.456, engagedViews: 900, shares: 3 });
check('YT yüzde yuvarlanır', yt.avg_view_pct === 72.5);
check('YT süre', yt.avg_view_seconds === 41 && yt.engaged_views === 900);
check('YT abone kazancı', ytInsightColumns({ subscribersGained: 12 }).subscribers_gained === 12);
check('YT eksik metrik null', ytInsightColumns({}).engaged_views === null);

check('tür süzgeci', isIgInsightKind('reels') && !isIgInsightKind('video') && !isIgInsightKind(null));

const NOW = Date.parse('2026-12-18T07:00:00Z');
const ago = (h: number) => new Date(NOW - h * 3_600_000).toISOString();
const items = [
  { id: 'yeni-bayat', publishedAt: ago(24 * 3), syncedAt: ago(30) },
  { id: 'yeni-taze', publishedAt: ago(24 * 2), syncedAt: ago(5) },
  { id: 'yeni-hic', publishedAt: ago(24 * 1), syncedAt: null },
  { id: 'eski-hic-1', publishedAt: ago(24 * 100), syncedAt: null },
  { id: 'eski-hic-2', publishedAt: ago(24 * 300), syncedAt: null },
  { id: 'eski-cekilmis', publishedAt: ago(24 * (REFRESH_DAYS + 5)), syncedAt: ago(24 * 30) },
  { id: 'tarihsiz', publishedAt: null, syncedAt: null },
];
const due = pickDue(items, NOW, 10).map((i) => i.id);
check('taze olan atlanır', !due.includes('yeni-taze'));
check('çekilmiş eski içerik tekrar sorulmaz', !due.includes('eski-cekilmis'));
check('önce yeniler, yeniden eskiye', due.slice(0, 2).join() === 'yeni-hic,yeni-bayat');
check('geçmiş yeniden eskiye', due.indexOf('eski-hic-1') < due.indexOf('eski-hic-2'));
check('tarihsiz en sona', due[due.length - 1] === 'tarihsiz');
check('sınır', pickDue(items, NOW, 2).length === 2);

check('açılış: ilk cümle', openingLine('Bir zamanlar Cobblestone vardı. Sonra her şey değişti.') === 'Bir zamanlar Cobblestone vardı.');
check('açılış: soru işaretiyle biter', openingLine('Hatırlıyor musun? O raund…') === 'Hatırlıyor musun?');
check('açılış: uzun cümle kısalır', (openingLine(Array.from({ length: 30 }, (_, i) => `k${i}`).join(' ')) ?? '').split(' ').length === 14);
check('açılış: sayıdan sonraki nokta bölmez', openingLine("Daha 16 yaşındaki oyuncu FACEIT'in 6. sırasında. Devamı.") === "Daha 16 yaşındaki oyuncu FACEIT'in 6. sırasında.");
check('açılış: boş', openingLine('  ') === null && openingLine(null) === null);
const tr = pickTranscribeDue([
  { id: 'eski', publishedAt: '2025-01-01', hasScript: false },
  { id: 'yeni', publishedAt: '2026-12-01', hasScript: false },
  { id: 'metinli', publishedAt: '2025-06-01', hasScript: true },
], 3).map((i) => i.id);
check('döküm: önce metni olan, sonra yeniden eskiye', tr.join() === 'metinli,yeni,eski');

const hookRows = Array.from({ length: 20 }, (_, i) => ({
  transcript: `Açılış cümlesi numara ${i} burada. Devamı.`, skipRate: 20 + i * 2, publishedAt: ago(24 * 30),
}));
const ev = hookEvidence([
  ...hookRows,
  { transcript: 'Açılış cümlesi numara 0 burada. Tekrar paylaşım.', skipRate: 60, publishedAt: ago(24 * 30) },
  { transcript: 'Çok yeni bir video açılışı burada.', skipRate: 5, publishedAt: ago(24) },
  { transcript: 'واضح۔', skipRate: 1, publishedAt: ago(24 * 30) },
], NOW, 4);
check('kanıt: en az geçilen başta', ev?.good[0].opening === 'Açılış cümlesi numara 1 burada.');
check('kanıt: aynı açılış birleşir (ortanca)', ev?.sample === 20 && ev?.good.every((h) => h.opening !== 'Açılış cümlesi numara 0 burada.') === true);
check('kanıt: en çok geçilen başta', ev?.bad[0].skipRate === 58);
check('kanıt: yeni video ve Türkçe olmayan girmez', ev?.good.every((h) => h.skipRate > 5) === true);
check('kanıt: az veri → null', hookEvidence(hookRows.slice(0, 5), NOW, 4) === null);

const body = (i: number) => `Metin ${i} ` + Array.from({ length: 45 }, (_, k) => `kelime${k}`).join(' ') + ` ${i} sayısı.`;
const scriptRows = Array.from({ length: 34 }, (_, i) => ({ transcript: body(i), views: 1000 + i * 100, publishedAt: ago(24 * 30) }));
const se = scriptEvidence([
  ...scriptRows,
  { transcript: body(33), views: 500, publishedAt: ago(24 * 30) },
  { transcript: body(99), views: 99_999, publishedAt: ago(24 * 3) },
  { transcript: body(98), views: 99_999, publishedAt: ago(24 * 400) },
  { transcript: 'Kısa metin.', views: 99_999, publishedAt: ago(24 * 30) },
  { transcript: body(97) + ' Çekiliş için takip edin.', views: 99_999, publishedAt: ago(24 * 30) },
  { transcript: body(96), views: 10, publishedAt: ago(24 * 30) },
], NOW, 3);
check('metin: en çok izlenen başta', se?.good[0].text.startsWith('Metin 33 ') === true);
check('metin: aynı metin tek, en çok izleneni kalır', se?.sample === 34 && se?.good[0].ratio > 1);
check('metin: en az izlenen başta', se?.bad[0].text.startsWith('Metin 0 ') === true);
check('metin: yeni, eski, kısa ve çekiliş girmez', [99, 98, 97].every((n) => !se?.good.some((g) => g.text.startsWith(`Metin ${n} `))));
check('metin: gösterim dışı kalan kötü örnek sayılmaz', !se?.bad.some((g) => g.text.startsWith('Metin 96 ')));
check('metin: ölçüler hesaplanır', se?.wordsGood === 49 && se?.numbersGood === 2);
check('metin: az veri → null', scriptEvidence(scriptRows.slice(0, 10), NOW, 3) === null);

function mvhd(version: 0 | 1, timescale: number, duration: number): Uint8Array {
  const b = new Uint8Array(200);
  const v = new DataView(b.buffer);
  const at = 40;
  b.set([0x6d, 0x76, 0x68, 0x64], at);
  b[at + 4] = version;
  if (version === 1) { v.setUint32(at + 24, timescale); v.setUint32(at + 28, 0); v.setUint32(at + 32, duration); }
  else { v.setUint32(at + 16, timescale); v.setUint32(at + 20, duration); }
  return b;
}
check('mp4 süre (v0)', mp4DurationSeconds(mvhd(0, 1000, 42_500)) === 42.5);
check('mp4 süre (v1)', mp4DurationSeconds(mvhd(1, 90_000, 2_700_000)) === 30);
check('mp4 süre yok → null', mp4DurationSeconds(new Uint8Array(100)) === null);

const curve = retentionCurve(
  ['elapsedVideoTimeRatio', 'audienceWatchRatio', 'relativeRetentionPerformance'],
  [[0.5, 0.41234, 0.6], [0, 1.2, 0.5], [0.1, 0.7, null], [1, 0.2, 0.4]],
);
check('eğri sıralı', curve.map((p) => p.at).join() === '0,0.1,0.5,1');
check('eğri yuvarlanır', curve[2].watch === 0.412);
check('eğri: ara noktada önceki değer', retentionAt(curve, 0.3) === 0.7);
check('eğri: başlık yoksa boş', retentionCurve(['x'], [[1]]).length === 0);

if (failed) { process.stdout.write(`\n${failed} test başarısız\n`); process.exit(1); }
process.stdout.write('\nhepsi geçti\n');
