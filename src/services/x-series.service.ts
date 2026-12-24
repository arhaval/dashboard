/**
 * Özel içerik kararları. Fikirleri `src/lib/x-series.ts` üretir; burada yalnız
 * karar verilenler durur: `ideas`, source = 'ozel', source_url = fikrin anahtarı.
 * Ayrı tablo yok; seçilenin tweet'ini haberlerle aynı gece işi bağlar.
 */

import { createAdminClient } from '@/lib/supabase/admin';
import { SERIES_SOURCE, type SeriesIdea, type SeriesRow } from '@/lib/x-series';

type Db = ReturnType<typeof createAdminClient>;

/** Karar verilmiş bütün fikirler, yeniden eskiye. Kararı geri alınan listede yoktur. */
export async function seriesRowsOf(db: Db): Promise<SeriesRow[]> {
  const { data } = await db.from('ideas')
    .select('id, title, source_url, draft_text, news_decision, news_decided_at')
    .eq('source', SERIES_SOURCE).not('news_decision', 'is', null)
    .order('news_decided_at', { ascending: false });
  return (data ?? []).map((r) => ({
    id: r.id, key: r.source_url, title: r.title, tweet: r.draft_text ?? '', decision: r.news_decision, decidedAt: r.news_decided_at,
  }));
}

/** Haber dışı tweet'leri ayırmak için. */
export async function seriesIds(db: Db): Promise<Set<string>> {
  const { data } = await db.from('ideas').select('id').eq('source', SERIES_SOURCE);
  return new Set((data ?? []).map((r) => r.id as string));
}

export const xSeriesService = {
  /** decision null: karar geri alınır, fikir yeniden önerilebilir. */
  async decide(idea: Pick<SeriesIdea, 'key' | 'title' | 'tweet'>, decision: 'take' | 'skip' | null, userId: string): Promise<void> {
    const db = createAdminClient();
    const now = new Date().toISOString();
    const row = {
      title: idea.title,
      draft_text: idea.tweet,
      news_decision: decision,
      news_decided_at: decision && now,
      news_decided_by: decision && userId,
      // Tweet eşleşmesi seçildiği andan sonrasına bakar.
      created_at: now,
    };
    const { data: updated, error } = await db.from('ideas').update(row)
      .eq('source', SERIES_SOURCE).eq('source_url', idea.key).select('id');
    if (error) throw new Error(error.message);
    if (updated.length > 0 || !decision) return;
    const { error: insertError } = await db.from('ideas')
      .insert({ ...row, source: SERIES_SOURCE, source_url: idea.key, status: 'OPEN' });
    if (insertError) throw new Error(insertError.message);
  },
};
