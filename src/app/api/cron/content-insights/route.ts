/**
 * İçerik başına giriş ve kurgu ölçüleri (Vercel Cron, her sabah).
 * Instagram gönderileri ve YouTube videoları çekildikten sonra çalışır.
 * Ardından Reels seslendirmelerini yazıya döker (günde 40; geçmiş birkaç günde biter)
 * ve metni olan pano kartlarını yayınlanan videolarına bağlar.
 */

import { contentInsightsService } from '@/services/content-insights.service';
import { contentMatchService } from '@/services/content-match.service';
import { denyCron } from '@/lib/cron-auth';

export const dynamic = 'force-dynamic';
// Instagram'da gönderi başına bir istek; ilk günlerde geçmiş de dolduruluyor.
export const maxDuration = 300;

export async function GET(request: Request) {
  const denied = denyCron(request);
  if (denied) return denied;

  const fail = (e: unknown) => ({ updated: 0, failed: 0, error: e instanceof Error ? e.message : 'çekim başarısız' });
  const [instagram, youtube, retention] = await Promise.all([
    contentInsightsService.syncInstagram().catch(fail),
    contentInsightsService.syncYoutube().catch(fail),
    contentInsightsService.syncRetention().catch(fail),
  ]);
  // Döküm, insight'lardan sonra: aynı Instagram token'ını sırayla kullansınlar.
  const transcripts = await contentInsightsService.transcribeReels().catch(fail);
  const durations = await contentInsightsService.fillReelDurations().catch(fail);
  // Eşleştirme dökümden ve süreden sonra: yeni Reels'in metni ve süresi bu adımlarda gelir.
  const matches = await contentMatchService.linkCards()
    .catch((e: unknown) => ({ instagram: 0, youtube: 0, cards: [], error: e instanceof Error ? e.message : 'eşleştirme başarısız' }));
  if ('error' in matches) console.error('[content-insights] eşleştirme:', matches.error);
  const errors = [instagram.error, youtube.error].filter(Boolean);
  if (transcripts.error) console.error('[content-insights] döküm:', transcripts.error);
  if (retention.error) console.error('[content-insights] izlenme eğrisi:', retention.error);
  if (errors.length) console.error('[content-insights]', errors.join(' | '));

  const status = errors.length === 2 ? 500 : errors.length ? 207 : 200;
  return Response.json({ instagram, youtube, retention, transcripts, durations, matches, at: new Date().toISOString() }, { status });
}
