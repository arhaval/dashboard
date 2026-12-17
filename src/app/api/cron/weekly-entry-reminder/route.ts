/**
 * Haftalık veri girişi hatırlatması (Vercel Cron) — her Pazar 20:00 TR.
 *
 * TikTok, X ve Kick'in sayıları otomatik gelmez; bildirim /social/haftalik
 * sayfasına götürür. Sayfa her bilgisayardan ve telefondan açılır. Hafta
 * zaten tamamsa bildirim gitmez.
 */

import { denyCron } from '@/lib/cron-auth';
import { entryWeek, isWeekComplete, weekCompleteness, weekLabel } from '@/lib/social-weekly';
import { getPlatformLabel } from '@/lib/utils';
import { notificationService } from '@/services/notification.service';
import { socialWeeklyService } from '@/services/social-weekly.service';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const denied = denyCron(request);
  if (denied) return denied;

  const week = entryWeek();
  const status = weekCompleteness(await socialWeeklyService.getWeek(week.start));
  const browser = status.filter((s) => s.missingBrowser.length > 0).map((s) => getPlatformLabel(s.platform));
  if (isWeekComplete(status) || browser.length === 0) {
    return Response.json({ outcome: 'SUCCESS', sent: false, week });
  }

  await notificationService.notify({
    roles: ['ADMIN'],
    title: `📊 ${weekLabel(week)} haftalık veri zamanı`,
    body: `${browser.join(', ')} sayılarını gir; bağlantılar sayfada, 3 dakika sürer.`,
    url: '/social/haftalik',
    tag: `weekly-entry-${week.start}`,
  });
  return Response.json({ outcome: 'SUCCESS', sent: true, week, browser });
}
