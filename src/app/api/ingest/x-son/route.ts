/**
 * Gün içinde atılan tweet'ler, saat başı (Grok haber taramasıyla birlikte).
 *
 *   POST /api/ingest/x-son
 *   Authorization: Bearer <INGEST_TOKEN>
 *   { "tweets": [ { "tweet_id", "tweet_url", "text", "posted_at", "post_type" } ] }
 *
 * Amaç: girilen haber geceyi beklemeden "Bugün"den düşsün. Yalnız YENİ tweet
 * eklenir ve sayısı yazılmaz; sayılar gece `/api/ingest/x-posts` ile gelir.
 * Boş liste geçerlidir (o saatte tweet atılmamış).
 */

import { denyIngest } from '@/lib/ingest-auth';
import { MAX_TWEETS, dedupeByTweetId, freshRow, recentSchema } from '@/lib/ingest/x-posts';
import { createAdminClient } from '@/lib/supabase/admin';
import { newsMatchService } from '@/services/news-match.service';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const denied = denyIngest(request);
  if (denied) return denied;

  const parsed = recentSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({
      error: `Geçersiz gövde: { "tweets": [...] } bekleniyor, en fazla ${MAX_TWEETS} tweet`,
      details: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    }, { status: 400 });
  }

  const rows = dedupeByTweetId(parsed.data.tweets).map(freshRow);
  let inserted = 0;
  if (rows.length > 0) {
    const { data, error } = await createAdminClient().from('x_posts')
      .upsert(rows, { onConflict: 'tweet_id', ignoreDuplicates: true }).select('tweet_id');
    if (error) return Response.json({ error: error.message }, { status: 500 });
    inserted = data?.length ?? 0;
  }
  // Bağlanamazsa tweet yine yazılmıştır; sonraki yükleme yeniden dener.
  const linked = inserted > 0 ? await newsMatchService.linkTweets().catch(() => null) : 0;
  return Response.json({ ok: true, received: rows.length, inserted, linked });
}
