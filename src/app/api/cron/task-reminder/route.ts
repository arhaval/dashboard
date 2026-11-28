/**
 * Görev hatırlatması (Vercel Cron) — her sabah 09:00 (Türkiye).
 *
 *  • Her kişiye: bugün biten ve geciken açık görevlerinin tek bildirimi.
 *  • Admin'e: geciken görevlerin kısa özeti.
 * Etiket kişi başına sabit; cihazda bildirimler üst üste yığılmaz.
 */

import { createAdminClient } from '@/lib/supabase/admin';
import { notificationService } from '@/services/notification.service';
import { denyCron } from '@/lib/cron-auth';
import { todayTR } from '@/lib/utils/dates';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

interface Row {
  title: string;
  due_date: string;
  assignee_id: string;
  assignee: { full_name: string } | null;
}

export async function GET(request: Request) {
  const denied = denyCron(request);
  if (denied) return denied;

  const today = todayTR();
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('tasks')
    .select('title, due_date, assignee_id, assignee:users!tasks_assignee_id_fkey(full_name)')
    .eq('status', 'OPEN')
    .lte('due_date', today);
  if (error) return Response.json({ sent: 0, error: error.message }, { status: 500 });

  const rows = (data ?? []) as unknown as Row[];
  const byPerson = new Map<string, Row[]>();
  for (const r of rows) byPerson.set(r.assignee_id, [...(byPerson.get(r.assignee_id) ?? []), r]);

  await Promise.all(
    [...byPerson.entries()].map(([userId, list]) => {
      const overdue = list.filter((r) => r.due_date < today).length;
      const first = list[0].title;
      return notificationService.notify({
        userIds: [userId],
        title: overdue ? `⏰ ${list.length} görevin var (${overdue} gecikti)` : `✅ Bugün ${list.length} görevin var`,
        body: list.length === 1 ? first : `${first} ve ${list.length - 1} görev daha`,
        url: '/',
        tag: 'task-reminder',
      });
    })
  );

  const overdueRows = rows.filter((r) => r.due_date < today);
  if (overdueRows.length) {
    const names = [...new Set(overdueRows.map((r) => r.assignee?.full_name?.split(' ')[0]).filter(Boolean))];
    await notificationService.notify({
      roles: ['ADMIN'],
      title: `📋 ${overdueRows.length} görev gecikti`,
      body: names.length ? `Bekleyen: ${names.join(', ')}` : 'Görevleri kontrol et.',
      url: '/gorevler',
      tag: 'task-overdue-summary',
    });
  }

  return Response.json({ people: byPerson.size, tasks: rows.length, overdue: overdueRows.length, at: new Date().toISOString() });
}
