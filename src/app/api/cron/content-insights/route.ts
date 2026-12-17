/**
 * İçerik başına giriş ve kurgu ölçüleri (Vercel Cron, her sabah).
 * Instagram gönderileri ve YouTube videoları çekildikten sonra çalışır.
 */

import { contentInsightsService } from '@/services/content-insights.service';
import { denyCron } from '@/lib/cron-auth';

export const dynamic = 'force-dynamic';
// Instagram'da gönderi başına bir istek; ilk günlerde geçmiş de dolduruluyor.
export const maxDuration = 300;

export async function GET(request: Request) {
  const denied = denyCron(request);
  if (denied) return denied;

  const fail = (e: unknown) => ({ updated: 0, failed: 0, error: e instanceof Error ? e.message : 'çekim başarısız' });
  const [instagram, youtube] = await Promise.all([
    contentInsightsService.syncInstagram().catch(fail),
    contentInsightsService.syncYoutube().catch(fail),
  ]);
  const errors = [instagram.error, youtube.error].filter(Boolean);
  if (errors.length) console.error('[content-insights]', errors.join(' | '));

  const status = errors.length === 2 ? 500 : errors.length ? 207 : 200;
  return Response.json({ instagram, youtube, at: new Date().toISOString() }, { status });
}
