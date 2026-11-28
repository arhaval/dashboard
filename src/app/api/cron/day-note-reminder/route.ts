/**
 * Günün notu hatırlatması (Vercel Cron) — 22:00 ve 23:00 (Türkiye).
 *
 * Bugünün notu yazılmadıysa yöneticiye "Bugün neler yaptık?" bildirimi gider.
 * Yazıldıysa sessiz kalır. İkinci çağrı (23:00) daha kısa ve son hatırlatma.
 * Pazar akşamı haftanın özetine de çağırır. Etiket sabit: cihazda ikinci
 * bildirim birincinin yerine geçer, üst üste yığılmaz.
 */

import { notificationService } from '@/services/notification.service';
import { dailyReportService } from '@/services/daily-report.service';
import { denyCron } from '@/lib/cron-auth';
import { journalStreak } from '@/lib/day-journal';
import { todayTR } from '@/lib/utils/dates';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

/** Türkiye saati (UTC+3, yaz saati yok). */
function trHour(now: Date): number {
  return (now.getUTCHours() + 3) % 24;
}

export async function GET(request: Request) {
  const denied = denyCron(request);
  if (denied) return denied;

  const now = new Date();
  const today = todayTR(now);
  const { dates, error } = await dailyReportService.writtenDatesForCron();
  if (error) return Response.json({ sent: false, error }, { status: 500 });

  const streak = journalStreak(dates, today);
  if (streak.writtenToday) return Response.json({ sent: false, reason: 'written', streak: streak.streak });

  const last = trHour(now) >= 23;
  const sunday = new Date(`${today}T12:00:00Z`).getUTCDay() === 0;
  const keep = streak.streak > 0 ? ` ${streak.streak} günlük seriyi bozma.` : '';

  await notificationService.notify({
    roles: ['ADMIN'],
    title: last ? '📝 Günün notu hâlâ boş' : '📝 Bugün neler yaptık?',
    body: last
      ? `İki dakika: ne yaptık, ne öğrendik, yarın ne yapacağız.${keep}`
      : `${sunday ? 'Haftanın özeti Günlük sayfasında hazır. ' : ''}Ne yaptık, ne öğrendik, yarın ne yapacağız?${keep}`,
    // Günlük sayfasında not kutusu en üstte — telefonda aşağı kaydırmadan yazılır.
    url: '/gunluk',
    tag: 'day-note-reminder',
  });

  return Response.json({ sent: true, last, streak: streak.streak, at: now.toISOString() });
}
