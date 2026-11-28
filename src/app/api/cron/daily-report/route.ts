/**
 * Gün özeti (Vercel Cron) — her gece 23:45 (Türkiye).
 *
 * Günün rakamlarını (girilen işler, yayınlanan içerik, biten görevler,
 * para, YouTube/Instagram takipçi) daily_reports'a dondurur. Ertesi gün ana
 * ekranda "Dün" olarak okunur; takipçi farkı önceki günün sayısından çıkar.
 * İdempotent: aynı gün ikinci kez çalışırsa üzerine yazar, nota dokunmaz.
 */

import { dailyReportService } from '@/services/daily-report.service';
import { denyCron } from '@/lib/cron-auth';
import { todayTR } from '@/lib/utils/dates';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request: Request) {
  const denied = denyCron(request);
  if (denied) return denied;

  const url = new URL(request.url);
  const requested = url.searchParams.get('gun');
  const day = requested && /^\d{4}-\d{2}-\d{2}$/.test(requested) ? requested : todayTR();

  const result = await dailyReportService.snapshot(day);
  if (result.error) return Response.json({ day, error: result.error }, { status: 500 });
  return Response.json({ day, metrics: result.metrics, at: new Date().toISOString() });
}
