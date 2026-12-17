/**
 * Sosyal medya günlük senkron (Vercel Cron) — her sabah 09:10 TR.
 *
 *   1) Twitch ve Kick takipçisi → bu ayın social_monthly_metrics satırı
 *      (src/services/channel-stats.service.ts)
 *   2) Geçen haftanın API'den gelen metrikleri → social_weekly_metrics
 *      (YouTube, Instagram, Twitch/Kick takipçi; src/services/social-weekly.service.ts)
 *      Her gün yeniden yazılır: YouTube Analytics 2–3 gün gecikmeyle oturur,
 *      Pazartesi yazılan sayı Perşembe'ye kadar tamamlanır. Takipçi ilk yazılanda kalır.
 *   3) Geçen hafta eksikse admine hatırlatma (tarayıcıdan okunacaklar:
 *      /social/haftalik). Tamamlanınca kendiliğinden susar.
 *
 * SESSİZ BAŞARI YOK: bir adım düştüyse 207, hepsi düştüyse 500 döner.
 */

import { channelStatsService } from '@/services/channel-stats.service';
import { socialWeeklyService } from '@/services/social-weekly.service';
import { notificationService } from '@/services/notification.service';
import { isWeekComplete, lastCompleteWeek, weekCompleteness, weekLabel, WEEKLY_METRICS } from '@/lib/social-weekly';
import { denyCron } from '@/lib/cron-auth';
import { getPlatformLabel } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request: Request) {
  const denied = denyCron(request);
  if (denied) return denied;

  const week = lastCompleteWeek();
  const [monthly, weekly] = await Promise.all([
    channelStatsService.syncFollowers(),
    socialWeeklyService.collectApi(week),
  ]);

  // Hatırlatma: API yazdıktan SONRA bakılır; kalan eksikler tarayıcı işidir.
  let reminder: { sent: boolean; missing?: string[]; error?: string } = { sent: false };
  try {
    const status = weekCompleteness(await socialWeeklyService.getWeek(week.start));
    if (!isWeekComplete(status)) {
      const browser = status.filter((s) => s.missingBrowser.length > 0);
      const missing = browser.map((s) => {
        const labels = s.missingBrowser.map((k) => WEEKLY_METRICS[s.platform].find((m) => m.key === k)?.label ?? k);
        return `${getPlatformLabel(s.platform)} (${labels.length})`;
      });
      if (missing.length > 0) {
        await notificationService.notify({
          roles: ['ADMIN'],
          title: `📊 ${weekLabel(week)} haftalık çekim bekliyor`,
          body: `Eksik: ${missing.join(', ')}. Haftalık giriş sayfasından 3 dakikada girilir.`,
          url: '/social/haftalik',
          // Hafta başına tek etiket: cihazda yığılmaz, her gün üstüne yazar.
          tag: `weekly-social-${week.start}`,
        });
        reminder = { sent: true, missing };
      }
    }
  } catch (e) {
    reminder = { sent: false, error: e instanceof Error ? e.message : 'hatırlatma başarısız' };
  }

  const failures = [
    ...monthly.filter((r) => !r.ok).map((r) => `aylık ${r.platform}: ${r.error}`),
    ...weekly.filter((r) => !r.ok).map((r) => `haftalık ${r.platform}: ${r.error}`),
    ...(reminder.error ? [`hatırlatma: ${reminder.error}`] : []),
  ];
  if (failures.length) console.error('[social-sync]', failures.join(' · '));

  const steps = monthly.length + weekly.length + 1;
  const outcome = failures.length === 0 ? 'SUCCESS' : failures.length < steps ? 'PARTIAL_SUCCESS' : 'FAILED';
  const status = outcome === 'SUCCESS' ? 200 : outcome === 'PARTIAL_SUCCESS' ? 207 : 500;
  return Response.json({ outcome, failures, week, monthly, weekly, reminder, at: new Date().toISOString() }, { status });
}
