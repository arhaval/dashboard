/** İçerik giriş/kurgu ölçüleri kurallarının testi: src/lib/content-insights.ts */
import { igInsightColumns, ytInsightColumns, pickDue, REFRESH_DAYS, isIgInsightKind } from '../src/lib/content-insights';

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

if (failed) { process.stdout.write(`\n${failed} test başarısız\n`); process.exit(1); }
process.stdout.write('\nhepsi geçti\n');
