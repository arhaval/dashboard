/**
 * Veri tazeliği — deterministik doğrulama.
 *
 *   pnpm exec tsx scripts/check-data-freshness.ts
 *
 * Veritabanına dokunmaz; yalnızca saf katmanı sınar.
 *
 * En önemli kontrol: GÜNLÜK CRON'DA 24 SAAT ALARM DEĞİLDİR. İlk yazımda eşik
 * 24 saatteydi ve üretim verisinde dört kaynağın dördü de tam 24.0 saatte,
 * CONNECTED durumdaydı — yani şerit her sabah 06:00'dan hemen önce kırmızıya
 * dönecekti. Her gün yanan bir uyarıyı kimse okumaz; o yüzden bu testler
 * eşiklerin cron sıklığıyla uyumunu çivileyor.
 */

import {
  FRESHNESS_THRESHOLDS,
  classifyAuto,
  classifyManual,
  freshnessSummary,
  humanizeHours,
  humanizeMonths,
  isAutoPlatform,
  monthsBetween,
  sortByUrgency,
  type PlatformFreshness,
} from '../src/constants/data-freshness';
import {
  HEALTH_THRESHOLDS,
  derivePlatformHealth,
  type IntegrationHealth,
} from '../src/app/(dashboard)/icerik-performansi/integration-health.constants';

let passed = 0;
const failures: string[] = [];

function check(name: string, condition: boolean, detail?: unknown) {
  if (condition) { passed += 1; return; }
  failures.push(detail === undefined ? name : `${name} — ${JSON.stringify(detail)}`);
}

function eq<T>(name: string, actual: T, expected: T) {
  check(name, JSON.stringify(actual) === JSON.stringify(expected), { actual, expected });
}

const NOW = new Date('2026-11-22T06:00:00.000Z');

/** NOW'dan `hours` saat önce. */
function ago(hours: number): string {
  return new Date(NOW.getTime() - hours * 3_600_000).toISOString();
}

function auto(hours: number | null, extra?: { broken?: boolean; reauth?: boolean }) {
  return classifyAuto(
    {
      platform: 'YOUTUBE',
      lastSuccessfulSyncAt: hours == null ? null : ago(hours),
      broken: extra?.broken ?? false,
      requiresReauthorization: extra?.reauth ?? false,
    },
    NOW
  );
}

// ── Eşikler cron sıklığıyla uyumlu olmalı ───────────────────────────────────

{
  // vercel.json: youtube-sync "0 6 * * *" → günde bir. integration_health'i
  // yazan tek cron o. Eşikler bu aralığın ÜSTÜNDE olmalı.
  check(
    'eşik: uyarı beklenen aralıktan büyük',
    FRESHNESS_THRESHOLDS.autoWarnHours > FRESHNESS_THRESHOLDS.expectedSyncHours,
    FRESHNESS_THRESHOLDS
  );
  check(
    'eşik: alarm uyarıdan büyük',
    FRESHNESS_THRESHOLDS.autoAlertHours > FRESHNESS_THRESHOLDS.autoWarnHours,
    FRESHNESS_THRESHOLDS
  );
  // Sağlık bandı ile şerit aynı gerçeğe aynı cevabı vermeli.
  eq('eşik: sağlık bandı şeritle aynı kaynaktan okuyor',
    [HEALTH_THRESHOLDS.staleAfterHours, HEALTH_THRESHOLDS.criticalAfterHours],
    [FRESHNESS_THRESHOLDS.autoWarnHours, FRESHNESS_THRESHOLDS.autoAlertHours]);
}

// ── Otomatik platform: yaşa göre durum ──────────────────────────────────────

{
  eq('oto: az önce senkronize → OK', auto(0.2).severity, 'OK');
  eq('oto: 12 saat → OK (günlük cron için normal)', auto(12).severity, 'OK');
  // REGRESYON: 24 saat günlük cron'un BEKLENEN aralığı, alarm değil.
  eq('oto: 24 saat → OK, alarm DEĞİL', auto(24).severity, 'OK');
  eq('oto: 25 saat → hâlâ OK (gecikme payı)', auto(25).severity, 'OK');
  eq('oto: 26 saat → WARN (bir çalıştırma kaçtı)', auto(26).severity, 'WARN');
  eq('oto: 47 saat → WARN', auto(47).severity, 'WARN');
  eq('oto: 48 saat → ALERT (iki çalıştırma kaçtı)', auto(48).severity, 'ALERT');
  eq('oto: 23 gün → ALERT', auto(23 * 24).severity, 'ALERT');

  check('oto: OK cümlesi "güncel" diye çelişmiyor',
    !auto(24).detail.toLowerCase().startsWith('güncel'), auto(24).detail);
}

// ── Otomatik platform: yetki ve bağlantı ────────────────────────────────────

{
  // Yetki koptuysa yaş önemsiz: taze bile olsa veri gelmeyecek.
  const reauth = auto(1, { reauth: true });
  eq('oto: yetki koptu → ALERT', reauth.severity, 'ALERT');
  eq('oto: yetki koptu → aksiyon gerekiyor', reauth.needsAction, true);

  const broken = auto(1, { broken: true });
  eq('oto: bağlantı bozuk → ALERT', broken.severity, 'ALERT');
  eq('oto: bağlantı bozuk ama yetki sorunu değil → aksiyon yok', broken.needsAction, false);

  const never = auto(null);
  eq('oto: hiç başarılı sync yok → ALERT', never.severity, 'ALERT');
  eq('oto: hiç sync yok → yaş etiketi "hiç"', never.age, 'hiç');

  // Saat kayması negatif yaş üretebilir; patlamamalı.
  eq('oto: gelecek tarihli sync → OK', auto(-2).severity, 'OK');
}

// ── Elle girilen platform: aya göre durum ───────────────────────────────────

function manual(month: string | null) {
  return classifyManual({ platform: 'X', lastMonthWithData: month }, '2026-11');
}

{
  eq('elle: bu ay girilmiş → OK', manual('2026-11').severity, 'OK');
  // İçinde bulunulan ay henüz girilmemiş olabilir — bu normaldir.
  eq('elle: geçen ay girilmiş → OK', manual('2026-10').severity, 'OK');
  eq('elle: 2 ay geride → WARN', manual('2026-09').severity, 'WARN');
  // KRİTİK AYRIM: 3 ay veri yok bir ARIZA değil, takip edilmeyen platform.
  eq('elle: 3 ay geride → IDLE, ALERT değil', manual('2026-08').severity, 'IDLE');
  eq('elle: 4 ay geride → IDLE', manual('2026-07').severity, 'IDLE');
  eq('elle: hiç veri yok → IDLE', manual(null).severity, 'IDLE');
  eq('elle: hiçbir durumda aksiyon istemez', [
    manual('2026-08').needsAction, manual(null).needsAction,
  ], [false, false]);

  eq('elle: bozuk ay formatı → IDLE', manual('kasim').severity, 'IDLE');
  // İleri tarihli giriş bayat sayılmaz.
  eq('elle: gelecek ay girilmiş → OK', manual('2026-12').severity, 'OK');
}

// ── Ay aritmetiği ───────────────────────────────────────────────────────────

{
  eq('ay farkı: aynı ay', monthsBetween('2026-11', '2026-11'), 0);
  eq('ay farkı: bir ay', monthsBetween('2026-10', '2026-11'), 1);
  eq('ay farkı: yıl sınırı', monthsBetween('2025-12', '2026-01'), 1);
  eq('ay farkı: 14 ay', monthsBetween('2025-09', '2026-11'), 14);
  eq('ay farkı: geçersiz girdi → null', monthsBetween('2026-13', '2026-11'), null);
  eq('ay farkı: null girdi → null', monthsBetween(null, '2026-11'), null);
}

// ── Etiketler ───────────────────────────────────────────────────────────────

{
  eq('etiket: 0.5 saat', humanizeHours(0.5), 'az önce');
  eq('etiket: 3 saat', humanizeHours(3), '3 saat');
  eq('etiket: 24 saat', humanizeHours(24), '1 gün');
  eq('etiket: 23 gün', humanizeHours(23 * 24), '23 gün');
  eq('etiket: 90 gün', humanizeHours(90 * 24), '3 ay');
  eq('etiket: sonsuz → tire', humanizeHours(Number.POSITIVE_INFINITY), '—');

  eq('etiket: bu ay', humanizeMonths(0), 'bu ay');
  eq('etiket: geçen ay', humanizeMonths(1), 'geçen ay');
  eq('etiket: 3 ay önce', humanizeMonths(3), '3 ay önce');
}

// ── Platform sınıflandırması ────────────────────────────────────────────────

{
  eq('otomatik: YouTube', isAutoPlatform('YOUTUBE'), true);
  eq('otomatik: Instagram', isAutoPlatform('INSTAGRAM'), true);
  eq('elle: X', isAutoPlatform('X'), false);
  eq('elle: Kick', isAutoPlatform('KICK'), false);
  eq('elle: Twitch', isAutoPlatform('TWITCH'), false);
}

// ── Sıralama ve özet ────────────────────────────────────────────────────────

function item(platform: string, severity: PlatformFreshness['severity']): PlatformFreshness {
  return {
    platform: platform as PlatformFreshness['platform'],
    mode: 'MANUAL', severity, age: '—', detail: '', needsAction: false,
  };
}

{
  const sorted = sortByUrgency([
    item('X', 'IDLE'), item('YOUTUBE', 'OK'),
    item('KICK', 'ALERT'), item('TIKTOK', 'WARN'),
  ]);
  eq('sıralama: sorunlu başta, takip edilmeyen sonda',
    sorted.map((i) => i.platform), ['KICK', 'TIKTOK', 'YOUTUBE', 'X']);

  // Aynı ciddiyette girdi sırası korunur ki şerit her yüklemede oynamasın.
  const stable = sortByUrgency([item('X', 'OK'), item('KICK', 'OK'), item('TIKTOK', 'OK')]);
  eq('sıralama: eşit ciddiyette sıra sabit',
    stable.map((i) => i.platform), ['X', 'KICK', 'TIKTOK']);
}

{
  const s1 = freshnessSummary([item('YOUTUBE', 'OK'), item('X', 'IDLE')]);
  eq('özet: takip edilen sağlıklıysa OK', s1.severity, 'OK');
  eq('özet: takip edilmeyen ayrı sayılır', s1.idle, ['X']);

  const s2 = freshnessSummary([item('YOUTUBE', 'WARN'), item('KICK', 'ALERT')]);
  eq('özet: en kötü durum belirler', s2.severity, 'ALERT');
  eq('özet: suçlu listesi yalnızca en kötü seviyeden', s2.offenders, ['KICK']);

  // Hepsi IDLE ise "her şey yolunda" demek yanıltıcı olur.
  const s3 = freshnessSummary([item('X', 'IDLE'), item('KICK', 'IDLE')]);
  eq('özet: takip edilen platform kalmadıysa OK deme', s3.severity, 'IDLE');

  const s4 = freshnessSummary([{ ...item('YOUTUBE', 'ALERT'), needsAction: true }]);
  eq('özet: aksiyon gerekliliği yukarı taşınır', s4.needsAction, true);
}

// ── Sağlık bandı artık her gün sahte alarm vermiyor ─────────────────────────

{
  function source(hours: number): IntegrationHealth {
    return {
      source: 'YOUTUBE_DATA_API',
      status: 'CONNECTED',
      lastSuccessfulSyncAt: ago(hours),
      lastAttemptAt: ago(hours),
      consecutiveFailureCount: 0,
      lastErrorCode: null,
      userSafeErrorMessage: null,
      requiresReauthorization: false,
      lastMetricsSourceDate: null,
    };
  }

  // REGRESYON: eski eşiklerle (12/24) bu iki kontrol de uyarı üretiyordu.
  const daily = derivePlatformHealth('YOUTUBE', [source(24)], NOW);
  eq('bant: 24 saat sonra uyarı YOK', daily.warning, null);
  eq('bant: 24 saat sonra durum CONNECTED', daily.status, 'CONNECTED');

  const stale = derivePlatformHealth('YOUTUBE', [source(30)], NOW);
  check('bant: 30 saat sonra uyarı var', stale.warning != null, stale.warning);

  const critical = derivePlatformHealth('YOUTUBE', [source(60)], NOW);
  eq('bant: 60 saat sonra DEGRADED', critical.status, 'DEGRADED');
}

// ── Sonuç ───────────────────────────────────────────────────────────────────

console.log(`\n${passed} kontrol geçti.`);
if (failures.length > 0) {
  console.error(`\n${failures.length} kontrol BAŞARISIZ:`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('Tümü başarılı ✓');
