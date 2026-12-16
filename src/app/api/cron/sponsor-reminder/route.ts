/**
 * Sponsor taksiti hatırlatması (Vercel Cron) — sabah 09:00 (Türkiye), yalnız yöneticiye.
 * Hangi gün çalacağı `lib/sponsor-reminders.ts` içinde; günün hepsi tek bildirimdir.
 */

import { sponsorService } from '@/services/sponsor.service';
import { notificationService } from '@/services/notification.service';
import { denyCron } from '@/lib/cron-auth';
import { remindersDueOn, reminderText } from '@/lib/sponsor-reminders';
import { todayTR } from '@/lib/utils/dates';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function GET(request: Request) {
  const denied = denyCron(request);
  if (denied) return denied;

  const today = todayTR();
  const { rows, error } = await sponsorService.getUnpaidInstallments();
  if (error) {
    console.error('[sponsor-reminder]', error);
    return Response.json({ sent: 0, error }, { status: 500 });
  }

  const due = remindersDueOn(rows, today);
  if (due.length > 0) {
    await notificationService.notify({
      roles: ['ADMIN'],
      ...reminderText(due, today),
      url: '/finance',
      tag: 'sponsor-installments',
    });
  }
  return Response.json({ unpaid: rows.length, reminded: due.length, at: new Date().toISOString() });
}
