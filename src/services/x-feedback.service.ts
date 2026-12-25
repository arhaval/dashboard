/**
 * Grok'a geri bildirim: attığımız tweet'lerin sonucundan çıkan dersler.
 * Grok haber seçmeden önce `/api/ingest/ogrenilenler`den okur.
 *
 * Yalnız X'te zaten herkese açık olan sayılar çıkar; ekip, ücret ya da karar
 * bilgisi girmez.
 */

import { createAdminClient } from '@/lib/supabase/admin';
import { daysAgoTR } from '@/lib/utils/dates';
import { groupVerdict, scoreTweets, topicSections, type ScoredTweet } from '@/lib/x-desk';
import { LEARN_DAYS, isPromo, learn, lessons, ratePosts } from '@/lib/x-forecast';
import { allTweets } from '@/services/x-desk.service';

/** Örnek olarak gösterilecek en iyi ve en kötü tweet sayısı. */
const EXAMPLES = 8;
/** Örnekler bu kadar yakın geçmişten: eski gündem yanlış yönlendirir. */
const EXAMPLE_DAYS = 45;

/** Grok'un bir daha getirmemesi için gösterilen haberler ve tweet'ler. */
const KNOWN_HOURS = 72;

const RULES = [
  'son_haberler ve son_tweetler listesindeki bir gelişmeyi başka kaynaktan yeniden getirme. Yalnız yeni bir şey varsa getir: söylenti resmîleştiyse ya da önemli bir ayrıntı eklendiyse, başlıkta yeni olanı yaz.',
  'Bunlar eğilimdir, kural değil: haber önemliyse listede olmasa da getir.',
  'Tutan anlatımı taklit etmek için söz, sayı ya da iddia uydurma; yalnız kaynakta geçeni yaz.',
  'Tutmayan konularda yalnız gerçekten büyük gelişmeyi getir.',
  'Örneklerde hesabın kendi duyuruları (yayın hakkı, e-posta tartışması) da var; onlar haber örneği değildir.',
  'Örnek tweet\'leri kopyalama; neden tuttuklarına bak.',
];

const round = (n: number) => Math.round(n * 100) / 100;

export const xFeedbackService = {
  async getLessons(now: Date = new Date()) {
    const db = createAdminClient();
    const knownFrom = new Date(now.getTime() - KNOWN_HOURS * 3_600_000).toISOString();
    const [tweets, { data: known }] = await Promise.all([
      allTweets(db, daysAgoTR(LEARN_DAYS, now)),
      db.from('ideas').select('title').eq('source', 'grok').gte('created_at', knownFrom).order('created_at', { ascending: false }),
    ]);
    const scored = scoreTweets(tweets, now.getTime());
    const model = learn(ratePosts(tweets, now.getTime()));
    const topics = topicSections(scored).flatMap((s) => s.topics.map((t) => ({ konu: t.label, kat: round(t.ratio), tweet: t.count, verdict: groupVerdict(t.ratio) })));
    const topicList = (v: ReturnType<typeof groupVerdict>) => topics.filter((t) => t.verdict === v).map(({ konu, kat, tweet }) => ({ konu, kat, tweet }));

    const since = now.getTime() - EXAMPLE_DAYS * 86_400_000;
    const recent = scored
      .filter((t) => t.post_type !== 'reply' && !isPromo(t.text) && t.ratio != null && Date.parse(t.posted_at) >= since)
      .sort((a, b) => (b.ratio ?? 0) - (a.ratio ?? 0));
    const fromNews = scored.filter((t) => t.news_id);

    return {
      aciklama: '@arhavalcom tweet sonuçlarından çıkan dersler. kat: ortanca tweet\'in kaç katı görüntülenme aldığı; 1,2 üstü tutuyor, 0,8 altı tutmuyor.',
      kurallar: RULES,
      son_haberler: (known ?? []).map((n) => n.title as string),
      son_tweetler: tweets.filter((t) => t.post_type !== 'reply' && t.posted_at >= knownFrom).map((t) => t.text),
      ogrenilen_tweet: model?.sample ?? 0,
      tutan_konular: topicList('works'),
      tutmayan_konular: topicList('fails'),
      anlatim: model ? lessons(model).map((l) => ({ ozellik: l.label, kat: round(l.ratio), tweet: l.count, tutuyor: l.works })) : [],
      en_iyi_tweetler: recent.slice(0, EXAMPLES).map(toExample),
      en_zayif_tweetler: recent.slice(EXAMPLES).slice(-EXAMPLES).map(toExample),
      senin_haberlerinden_atilanlar: fromNews.map((t) => ({ ...toExample(t), hazir_metinle: t.news_match === 'draft' })),
    };
  },
};

function toExample(t: ScoredTweet) {
  return { metin: t.text, goruntulenme: t.impressions, kat: t.ratio == null ? null : round(t.ratio) };
}
