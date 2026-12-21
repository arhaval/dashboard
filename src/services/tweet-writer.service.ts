/**
 * Haberden tweet yazdırır. Hesabın kendi tutan tweetleri üslup örneği olur.
 *
 * Neden Claude: panelde Fikir Havuzu ve İçerik Performansı zaten Claude
 * kullanıyor (aynı ANTHROPIC_API_KEY). Motor'un OpenAI hattına
 * dokunulmadı — o Reels metni yazıyor, bu tweet; ikisi ayrı iş.
 */

import { createAdminClient } from '@/lib/supabase/admin';
import { parseNewsDraft } from '@/lib/news-draft';
import {
  buildTweetPrompt,
  parseTweetVariants,
  pickExamples,
  type TweetSource,
} from '@/lib/tweet-writer';

const API_URL = 'https://api.anthropic.com/v1/messages';
/** Kısa metin, ucuz model: çağrı başına kuruşun altında. */
const MODEL = 'claude-haiku-5-5';
/** Üç tweet + ayraçlar; fazlası gereksiz. */
const MAX_TOKENS = 900;
/** Üslup örneği seçilen havuz. Hepsini çekmeye gerek yok. */
const POOL = 400;

export interface TweetDraftResult {
  variants?: string[];
  error?: string;
}

export const tweetWriterService = {
  async write(ideaId: string): Promise<TweetDraftResult> {
    const KEY = process.env.ANTHROPIC_API_KEY;
    if (!KEY) return { error: 'ANTHROPIC_API_KEY tanımlı değil' };

    const db = createAdminClient();

    const { data: idea } = await db
      .from('ideas')
      .select('title, summary, draft_text')
      .eq('id', ideaId)
      .maybeSingle();
    if (!idea) return { error: 'Haber bulunamadı' };

    // Üslup örnekleri: en çok görüntülenen gerçek tweetler.
    const { data: tweets } = await db
      .from('x_posts')
      .select('text, impressions, post_type, has_media, posted_at')
      .not('impressions', 'is', null)
      .order('impressions', { ascending: false })
      .limit(POOL);

    const examples = pickExamples((tweets ?? []) as TweetSource[]);
    if (examples.length === 0) {
      return { error: 'Üslup örneği yok: x_posts boş. Grok tweet göndermeye başlayınca çalışır.' };
    }

    // Olgular: Grok'un taslağından özet ve notlar; hazır tweet'i VERMİYORUZ.
    // Verseydik model onu kopyalardı ve sorun aynen sürerdi.
    const parsed = parseNewsDraft(idea.draft_text as string | null);
    const facts = [
      parsed.summary,
      ...parsed.fields.filter((f) => f.label !== 'Kaynak').map((f) => `${f.label}: ${f.value}`),
      (idea.summary as string | null) ?? '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const prompt = buildTweetPrompt({ title: idea.title as string, facts, examples });

    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'x-api-key': KEY,
          'anthropic-version': '2023-06-01',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: MODEL,
          max_tokens: MAX_TOKENS,
          messages: [{ role: 'user', content: prompt }],
        }),
      });

      if (!res.ok) {
        const body = await res.text();
        return { error: `Claude API hatası (${res.status}): ${body.slice(0, 200)}` };
      }

      const data = (await res.json()) as { content?: { type: string; text?: string }[] };
      const output = (data.content ?? [])
        .filter((b) => b.type === 'text')
        .map((b) => b.text ?? '')
        .join('\n');

      const variants = parseTweetVariants(output);
      if (variants.length === 0) return { error: 'Model boş yanıt döndürdü' };
      return { variants };
    } catch (e) {
      return { error: `Claude API'ye ulaşılamadı: ${(e as Error).message}` };
    }
  },
};
