/**
 * Tweet bazında X verisini dışarıdan kabul eder (Grok her gece 00:05 TSİ).
 *
 *   POST /api/ingest/x-posts
 *   Authorization: Bearer <INGEST_TOKEN>
 *   { "tweets": [ { "tweet_id": "...", "tweet_url": "...", "text": "...",
 *                   "posted_at": "2026-12-20T18:30:00Z", "post_type": "normal",
 *                   "impressions": 0, "likes": 0, ... } ] }
 *
 * Grok son 14 günü her gece yeniden gönderiyor: yeni tweet eklenir, eskinin
 * zamanla artan sayıları güncellenir. Bu yüzden tweet_id üzerinden upsert.
 * null gönderilen alan mevcut değeri EZMEZ (link_clicks / profile_clicks'i
 * X genel API'si vermiyor, Grok null geçiyor).
 */

import { createAdminClient } from '@/lib/supabase/admin';
import { denyIngest } from '@/lib/ingest-auth';
import { newsMatchService } from '@/services/news-match.service';
import {
  MAX_TWEETS,
  batchSchema,
  dedupeByTweetId,
  futureWarnings,
  rowFields,
} from '@/lib/ingest/x-posts';

export const dynamic = 'force-dynamic';

/** Satırı kim yazdı: aynı tabloya ileride elle de girilebilir. */
const KAYNAK = 'grok';

export async function POST(request: Request) {
  const denied = denyIngest(request);
  if (denied) return denied;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Gövde geçerli JSON değil' }, { status: 400 });
  }

  const parsed = batchSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        error: `Geçersiz gövde: { "tweets": [...] } bekleniyor, en fazla ${MAX_TWEETS} tweet`,
        details: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      },
      { status: 400 }
    );
  }

  const tweets = dedupeByTweetId(parsed.data.tweets);
  const db = createAdminClient();

  // Kaçı yeni kaçı güncelleme: Grok her gece aynı 14 günü gönderiyor, "500
  // satır yazıldı" cevabı hiçbir şey söylemez. Yeni/güncel ayrımı rutinin
  // çalıştığını ve yeni tweet gelip gelmediğini gösterir.
  const ids = tweets.map((t) => t.tweet_id);
  const { data: mevcutlar, error: okumaHatasi } = await db
    .from('x_posts')
    .select('tweet_id')
    .in('tweet_id', ids);
  if (okumaHatasi) return Response.json({ error: okumaHatasi.message }, { status: 500 });

  const vardi = new Set((mevcutlar ?? []).map((r) => r.tweet_id as string));
  const simdi = new Date().toISOString();

  const satirlar = tweets.map((t) => ({
    ...rowFields(t),
    source: KAYNAK,
    updated_at: simdi,
  }));

  const { error } = await db.from('x_posts').upsert(satirlar, { onConflict: 'tweet_id' });
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const updated = tweets.filter((t) => vardi.has(t.tweet_id)).length;

  // Yeni tweet'ler haberleriyle eşleşir. Olmazsa tweet'ler yine yazılmıştır;
  // eşleşmeyenler ertesi gece yeniden denenir.
  const linked = await newsMatchService.linkTweets().catch(() => null);

  return Response.json({
    ok: true,
    received: parsed.data.tweets.length,
    inserted: tweets.length - updated,
    updated,
    linked,
    warnings: futureWarnings(tweets),
  });
}
