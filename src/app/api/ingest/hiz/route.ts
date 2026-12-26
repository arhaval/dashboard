/**
 * GEÇİCİ ölçüm ucu: panelin yavaşlığı nerede, SUNUCUDAN ölçer.
 *
 * Ev bağlantısından ölçmek yanıltıyordu: Supabase'e her gidiş-dönüş evden
 * 150-750 ms, Vercel'in fra1 bölgesinden çok daha az. Ölçüm bitince bu dosya
 * silinecek.
 *
 *   GET /api/ingest/hiz   Authorization: Bearer <INGEST_TOKEN>
 */

import { denyIngest } from '@/lib/ingest-auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { daysAgoTR } from '@/lib/utils/dates';
import { allTweets, sonOlcum, xDeskService } from '@/services/x-desk.service';
import { videoPerformanceService } from '@/services/video-performance.service';
import { instagramPerformanceService } from '@/services/instagram-performance.service';
import { workItemService } from '@/services/work-item.service';
import { contentQueueService } from '@/services/content-queue.service';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

async function olc(ad: string, is: () => PromiseLike<unknown>): Promise<[string, number]> {
  const t0 = performance.now();
  try {
    await is();
  } catch {
    return [`${ad} (HATA)`, Math.round(performance.now() - t0)];
  }
  return [ad, Math.round(performance.now() - t0)];
}

/** Eski yol: sayfalar sırayla, sayma sorgusu yok. Karşılaştırma için. */
async function sirayla(db: ReturnType<typeof createAdminClient>, bas: string) {
  const SAYFA = 1000;
  let n = 0;
  for (;;) {
    const { data } = await db
      .from('x_posts')
      .select('tweet_id, tweet_url, text, posted_at, post_type, is_thread, has_media, media_type, impressions, likes, replies, reposts, quotes, bookmarks, news_id, news_match')
      .gte('posted_at', bas)
      .order('posted_at', { ascending: false })
      .range(n * SAYFA, (n + 1) * SAYFA - 1);
    if (!data || data.length < SAYFA) return null;
    n += 1;
  }
}

export async function GET(request: Request) {
  const denied = denyIngest(request);
  if (denied) return denied;

  const db = createAdminClient();
  const bas = `${daysAgoTR(180)}T00:00:00+03:00`;
  const olcumler: [string, number][] = [];

  // Sırayla: aynı anda çalışırlarsa birbirlerini bekletir, sayı anlamsızlaşır.
  olcumler.push(await olc('0 bos sorgu (gidis-donus tabani)', () =>
    db.from('x_posts').select('tweet_id').limit(1).then(() => null)));
  olcumler.push(await olc('1 x_posts sayim', () =>
    db.from('x_posts').select('tweet_id', { count: 'exact', head: true }).gte('posted_at', bas).then(() => null)));
  olcumler.push(await olc('2 x_posts sayfa 0 (1000 satir, tum sutunlar)', () =>
    db.from('x_posts')
      .select('tweet_id, tweet_url, text, posted_at, post_type, is_thread, has_media, media_type, impressions, likes, replies, reposts, quotes, bookmarks, news_id, news_match')
      .gte('posted_at', bas).order('posted_at', { ascending: false }).range(0, 999).then(() => null)));
  olcumler.push(await olc('3 allTweets (tum sayfalar)', () => allTweets(db, daysAgoTR(180))));
  olcumler.push(await olc('3b allTweets SIRAYLA (eski yol)', () => sirayla(db, bas)));
  olcumler.push(await olc('4 xDeskService.getView', () => xDeskService.getView()));
  olcumler.push(await olc('5 videoPerformance.getAllScored', () => videoPerformanceService.getAllScored()));
  olcumler.push(await olc('6 instagramPerformance.getAllScored', () => instagramPerformanceService.getAllScored()));
  olcumler.push(await olc('7 workItem.getDashboardData', () =>
    workItemService.getDashboardData(new Date().toISOString().slice(0, 7), 6)));
  olcumler.push(await olc('8 contentQueue.getAll', () => contentQueueService.getAll()));

  return Response.json({
    bolge: process.env.VERCEL_REGION ?? 'yerel',
    olcumler: Object.fromEntries(olcumler),
    getViewIcinde: sonOlcum,
  });
}
