/**
 * Haber ↔ tweet bağını yazar. Kural `src/lib/news-match.ts`.
 * Her gece tweet'ler gelince çalışır (`/api/ingest/x-posts`).
 */

import { createAdminClient } from '@/lib/supabase/admin';
import { parseNewsDraft } from '@/lib/news-draft';
import { buildWeights, matchTweet, type MatchNews } from '@/lib/news-match';
import { parseHeadline } from '@/lib/news-wire';
import { daysAgoTR } from '@/lib/utils/dates';
import { WINDOW_DAYS } from '@/lib/x-desk';
import { SERIES_SOURCE } from '@/lib/x-series';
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
      db.from('ideas').select('id, title, draft_text, created_at, source').in('source', ['grok', SERIES_SOURCE])
        .gte('created_at', `${daysAgoTR(NEWS_DAYS, now)}T00:00:00+03:00`)
        .order('created_at', { ascending: false }).limit(NEWS_LIMIT),
    ]);
    if (error) throw new Error(error.message);

    const news = (ideas ?? []).map(toMatchNews);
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

  /** Tweet'i habere elle bağlar. Tweet panele gelmemişse false. */
  async linkManually(newsId: string, tweetId: string): Promise<boolean> {
    const { data, error } = await createAdminClient().from('x_posts')
      .update({ news_id: newsId, news_match: 'manual' }).eq('tweet_id', tweetId).select('tweet_id');
    if (error) throw new Error(error.message);
    return (data ?? []).length > 0;
  },

  /** Yanlış bağı koparır; otomatik eşleşme bu tweet'i bir daha bağlamaz. */
  async unlink(tweetId: string): Promise<void> {
    const { error } = await createAdminClient().from('x_posts')
      .update({ news_id: null, news_match: 'rejected' }).eq('tweet_id', tweetId);
    if (error) throw new Error(error.message);
  },
};

/** Haftanın başında seçilen özel içerik hafta sonuna kadar atılabilir. */
const SERIES_HOURS = 7 * 24;

function toMatchNews(row: { id: string; title: string; draft_text: string | null; created_at: string; source: string }): MatchNews {
  if (row.source === SERIES_SOURCE) {
    // Fikrin kısa adı ("Yılın transferi") başka tweet'lere de benzer; yalnız metin aranır.
    const text = row.draft_text ?? '';
    return { id: row.id, createdAt: row.created_at, title: text, body: text, draftTweet: text, maxHours: SERIES_HOURS };
  }
  const draft = parseNewsDraft(row.draft_text);
  return {
    id: row.id,
    createdAt: row.created_at,
    title: parseHeadline(row.title).text,
    body: `${draft.summary}\n${draft.tweet ?? ''}`,
    // İlk haberlerde hazır tweet ayrı işaretlenmemişti, metnin kendisiydi.
    draftTweet: draft.tweet ?? draft.summary,
  };
}
