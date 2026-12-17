/**
 * Instagram sabah özeti (Vercel Cron) — her gün 10:00 TR.
 *
 * Dünün görüntülenme / beğeni / yorum sayısı ve haftanın (Pazartesi → dün)
 * 300–500 bin hedefine göre durumu admine bildirim olarak gider.
 * Hedef ve metin: src/lib/instagram-goal.ts.
 *
 * SESSİZ BAŞARI YOK: Instagram verisi alınamazsa 500 döner.
 */

import { denyCron } from '@/lib/cron-auth';
import { dailyDigest } from '@/lib/instagram-goal';
import { weekUnixRange } from '@/lib/social-weekly';
import { addDaysISO, todayTR, weekStartOf } from '@/lib/utils/dates';
import { instagramService } from '@/services/instagram.service';
import { notificationService } from '@/services/notification.service';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request: Request) {
  const denied = denyCron(request);
  if (denied) return denied;

  const yesterday = addDaysISO(todayTR(), -1);
  const weekStart = weekStartOf(yesterday);
  const day = weekUnixRange({ start: yesterday, end: yesterday });
  const week = weekUnixRange({ start: weekStart, end: yesterday });
  const [dayTotals, weekTotals] = await Promise.all([
    instagramService.queryRange(day.since, day.until),
    instagramService.queryRange(week.since, week.until),
  ]);
  if (!dayTotals || !weekTotals) {
    console.error('[instagram-daily] Instagram verisi alınamadı');
    return Response.json({ outcome: 'FAILED', error: 'Instagram verisi alınamadı (bağlı mı?)' }, { status: 500 });
  }

  const daysElapsed = Math.round((Date.parse(yesterday) - Date.parse(weekStart)) / 86_400_000) + 1;
  const message = dailyDigest(dayTotals, weekTotals.views, daysElapsed);
  await notificationService.notify({
    roles: ['ADMIN'],
    ...message,
    url: '/social',
    // Günde tek bildirim: cihazda bir öncekinin üstüne yazar.
    tag: 'instagram-daily',
  });

  return Response.json({ outcome: 'SUCCESS', yesterday, weekStart, day: dayTotals, weekViews: weekTotals.views, message });
}
