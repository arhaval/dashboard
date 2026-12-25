/**
 * Haber ↔ tweet bağını yazar. Kural `src/lib/news-match.ts`.
 * Tweet (`/api/ingest/x-son` saat başı, `/api/ingest/x-posts` gece) ya da haber
 * (`/api/ingest/haber`) gelince çalışır.
 */

import { createAdminClient } from '@/lib/supabase/admin';
import { parseNewsDraft } from '@/lib/news-draft';
import { buildWeights, copyOf, matchTweet, type CopyNews } from '@/lib/news-match';
import { parseConfidence, parseHeadline } from '@/lib/news-wire';
import { daysAgoTR } from '@/lib/utils/dates';
import { WINDOW_DAYS } from '@/lib/x-desk';
import { X_HANDLE, embedUrl, parseEmbed, postedAtOf } from '@/lib/x-link';
import { allTweets } from '@/services/x-desk.service';

/** Tweet'ler 14 gün boyunca yeniden geliyor; eşleşmeyen o sürede denenir. */
const TWEET_DAYS = 14;
/** Haber tweet'ten önce gelir; pencerenin başındaki tweet için biraz daha geriye bakılır. */
const NEWS_DAYS = TWEET_DAYS + 3;
/** Supabase tek istekte en çok bu kadar satır verir (günde ~20 haber geliyor). */
const NEWS_LIMIT = 1000;

export const newsMatchService = {
  /** Bağı olmayan son tweet'leri eşler; kaç bağ kurduğunu döner. Eski bağa dokunmaz. */
  async linkTweets(now: Date = new Date()): Promise<number> {
    const db = createAdminClient();
    const [tweets, { data: ideas, error }] = await Promise.all([
      allTweets(db, daysAgoTR(WINDOW_DAYS, now)),
      db.from('ideas').select(NEWS_COLUMNS).eq('source', 'grok')
        .gte('created_at', `${daysAgoTR(NEWS_DAYS, now)}T00:00:00+03:00`)
        .order('created_at', { ascending: false }).limit(NEWS_LIMIT),
    ]);
    if (error) throw new Error(error.message);

    // Kopyaya bağlanırsa asıl haber "Bugün"de kalırdı.
    const news = (ideas ?? []).filter((r) => !isCopy(r)).map(toMatchNews);
    const weight = buildWeights(tweets.map((t) => t.text));
    const since = Date.parse(`${daysAgoTR(TWEET_DAYS, now)}T00:00:00+03:00`);
    let linked = 0;

    for (const t of tweets) {
      if (t.news_match || t.post_type === 'reply' || Date.parse(t.posted_at) < since) continue;
      const match = matchTweet({ text: t.text, postedAt: t.posted_at }, news, weight);
      if (!match) continue;
      const { error: writeError } = await db.from('x_posts')
        .update({ news_id: match.newsId, news_match: match.link })
        // Bu arada elle bağlanmış ya da koparılmış olabilir; onun üstüne yazılmaz.
        .eq('tweet_id', t.tweet_id).is('news_match', null);
      if (writeError) throw new Error(writeError.message);
      linked += 1;
    }
    return linked;
  },

  /**
   * Yeni haberi masaya yerleştirir. Son iki günde gelmiş bir haberin kopyasıysa
   * "Girmedik"e geçer (silinmez, geri alınabilir); tweet'i atılmışsa bağlanır.
   */
  async settle(newsId: string, now: Date = new Date()): Promise<NewsPlace> {
    const db = createAdminClient();
    const [tweets, { data, error }] = await Promise.all([
      allTweets(db, daysAgoTR(WINDOW_DAYS, now)),
      db.from('ideas').select(NEWS_COLUMNS).eq('source', 'grok')
        .gte('created_at', `${daysAgoTR(NEWS_DAYS, now)}T00:00:00+03:00`)
        .order('created_at', { ascending: false }).limit(NEWS_LIMIT),
    ]);
    if (error) throw new Error(error.message);
    const news = (data ?? []).filter((r) => r.id === newsId || !isCopy(r)).map(toMatchNews);
    const fresh = news.find((n) => n.id === newsId);
    if (!fresh) return 'new';

    const weight = buildWeights([...tweets.map((t) => t.text), ...news.map((n) => n.title)]);
    if (copyOf(fresh, news, weight)) {
      const { error: writeError } = await db.from('ideas')
        .update({ news_decision: 'skip', news_decided_at: now.toISOString(), news_decided_by: null })
        .eq('id', newsId).is('news_decision', null);
      if (writeError) throw new Error(writeError.message);
      return 'copy';
    }
    await this.linkTweets(now);
    const { count } = await db.from('x_posts').select('tweet_id', { count: 'exact', head: true }).eq('news_id', newsId);
    return count ? 'shared' : 'new';
  },

  /**
   * Tweet'i habere elle bağlar. Panele henüz gelmemiş tweet X'ten okunup
   * sayısız eklenir; sayıları gece gelen yükleme aynı satıra yazar.
   */
  async linkManually(newsId: string, tweetId: string): Promise<LinkResult> {
    const db = createAdminClient();
    if (await setLink(db, newsId, tweetId)) return 'linked';

    const post = await readPost(tweetId);
    if (post === 'missing' || post === 'unreachable') return post;
    if (post.handle !== X_HANDLE) return 'foreign';
    const { error } = await db.from('x_posts').upsert({
      tweet_id: tweetId,
      tweet_url: `https://x.com/${X_HANDLE}/status/${tweetId}`,
      text: post.text || '(yalnız görsel)',
      posted_at: postedAtOf(tweetId),
      post_type: 'normal',
      has_media: post.hasMedia,
      source: MANUAL_SOURCE,
    }, { onConflict: 'tweet_id', ignoreDuplicates: true });
    if (error) throw new Error(error.message);
    return (await setLink(db, newsId, tweetId)) ? 'linked' : 'missing';
  },

  /** Yanlış bağı koparır; otomatik eşleşme bu tweet'i bir daha bağlamaz. */
  async unlink(tweetId: string): Promise<void> {
    const { error } = await createAdminClient().from('x_posts')
      .update({ news_id: null, news_match: 'rejected' }).eq('tweet_id', tweetId);
    if (error) throw new Error(error.message);
  },
};

const NEWS_COLUMNS = 'id, title, draft_text, created_at, news_decision, news_decided_by';

/** copy: aynı haber zaten masada. shared: biz çoktan atmışız. */
export type NewsPlace = 'new' | 'copy' | 'shared';

interface NewsRow { id: string; title: string; draft_text: string | null; created_at: string; news_decision: string | null; news_decided_by: string | null }

/** Kararı kişi değil panel vermiş: aynı haberin kopyası. */
const isCopy = (r: NewsRow) => r.news_decision === 'skip' && r.news_decided_by === null;

/** Yalnız elle bağlanan satır; gece yükleme gelince 'grok' olur. */
const MANUAL_SOURCE = 'panel';
const X_TIMEOUT_MS = 8000;

/** missing: tweet yok ya da silinmiş. foreign: başka hesabın. unreachable: X cevap vermedi. */
export type LinkResult = 'linked' | 'missing' | 'foreign' | 'unreachable';

async function setLink(db: ReturnType<typeof createAdminClient>, newsId: string, tweetId: string): Promise<boolean> {
  const { data, error } = await db.from('x_posts')
    .update({ news_id: newsId, news_match: 'manual' }).eq('tweet_id', tweetId).select('tweet_id');
  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
}

async function readPost(tweetId: string): Promise<NonNullable<ReturnType<typeof parseEmbed>> | 'missing' | 'unreachable'> {
  try {
    const res = await fetch(embedUrl(tweetId), { cache: 'no-store', signal: AbortSignal.timeout(X_TIMEOUT_MS) });
    if (res.status === 404) return 'missing';
    return (res.ok && parseEmbed(await res.json())) || 'unreachable';
  } catch {
    return 'unreachable';
  }
}

function toMatchNews(row: NewsRow): CopyNews {
  const draft = parseNewsDraft(row.draft_text);
  return {
    id: row.id,
    createdAt: row.created_at,
    title: parseHeadline(row.title).text,
    body: `${draft.summary}\n${draft.tweet ?? ''}`,
    // İlk haberlerde hazır tweet ayrı işaretlenmemişti, metnin kendisiydi.
    draftTweet: draft.tweet ?? draft.summary,
    rumour: parseConfidence(draft.confidence)?.tone === 'warning',
  };
}
