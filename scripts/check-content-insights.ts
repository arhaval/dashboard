/** İçerik giriş/kurgu ölçüleri kurallarının testi: src/lib/content-insights.ts */
import { igInsightColumns, ytInsightColumns, pickDue, REFRESH_DAYS, isIgInsightKind, openingLine, pickTranscribeDue, hookEvidence } from '../src/lib/content-insights';

let failed = 0;
function check(name: string, ok: boolean) {
  if (!ok) failed++;
  process.stdout.write(`${ok ? '✓' : '✗'} ${name}\n`);
}

const ig = igInsightColumns({ reach: 13097, saved: 37, shares: 24, ig_reels_avg_watch_time: 23428, reels_skip_rate: 39.2 });
check('IG izlenme süresi ms → sn', ig.avg_watch_seconds === 23.4);
check('IG saved → saves', ig.saves === 37);
check('IG skip rate aynen', ig.skip_rate === 39.2);
const post = igInsightColumns({ reach: 10, saved: 0 });
check('gönderide süre yok → null, 0 değil', post.avg_watch_seconds === null && post.skip_rate === null);
check('gerçek 0 korunur', post.saves === 0);

const yt = ytInsightColumns({ averageViewDuration: 41, averageViewPercentage: 72.456, engagedViews: 900, shares: 3 });
check('YT yüzde yuvarlanır', yt.avg_view_pct === 72.5);
check('YT süre', yt.avg_view_seconds === 41 && yt.engaged_views === 900);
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

if (failed) { process.stdout.write(`\n${failed} test başarısız\n`); process.exit(1); }
process.stdout.write('\nhepsi geçti\n');
