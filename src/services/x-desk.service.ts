/**
 * X Masası'nın verisi. Hesabı src/lib/x-desk.ts yapar; burası yalnızca okur.
 *
 * x_posts ve ideas RLS altında; admin istemcisiyle okunur ve sayfa admin
 * yetkisi ister. Tweet'lerin ham listesi DIŞARI ÇIKMAZ: ekran özet gösteriyor,
 * yüzlerce satırı istemciye yollamak hem gereksiz hem ağır.
 */

import { createAdminClient } from '@/lib/supabase/admin';
import { daysAgoTR, todayTR, trDayOf, weekStartOf, addDaysISO } from '@/lib/utils/dates';
import { deskDays, parseHeadline, withoutMediaLink } from '@/lib/news-wire';
import {
  LEARN_DAYS,
  cutoffsOf,
  forecastTweet,
  learn,
  lessons,
  levelOf,
  ratePosts,
  type XAccuracy,
  type XForecastLevel,
  type XLesson,
  type XReason,
} from '@/lib/x-forecast';
import { parseNewsDraft, type DraftAdvice } from '@/lib/news-draft';
import { linkImpact, type ImpactGroup } from '@/lib/news-match';
import { buildBenchmarks, type Benchmark } from '@/lib/x-benchmarks';
import {
  WINDOW_DAYS,
  bestTweet,
  dayElapsed,
  measuredDay,
  dayVerdict,
  giveawayNotes,
  isGiveaway,
  type GiveawayNote,
  daySummary,
  engagementOf,
  scoreTweets,
  mostViewedTweet,
  topicSections,
  type DaySummary,
  type ScoredTweet,
  type TweetNewsMatch,
  type TweetRow,
  type TopicSection,
} from '@/lib/x-desk';

/** Günün gidişatı kaç günlük geçmişe göre ölçülür. */
const RECENT_DAYS = 14;

/** Haberin akıbeti: kararsız (null), girdik, girmedik. */
export type NewsDecision = 'take' | 'skip';

export interface NewsItem {
  id: string;
  title: string;
  sourceUrl: string | null;
  draftText: string | null;
  createdAt: string;
  decision: NewsDecision | null;
  decidedAt: string | null;
  /** RESMİ / SÖYLENTİ gibi, Grok'un yazdığı hâliyle; ekran `parseConfidence` ile okur. */
  confidence: string | null;
  /** Grok'un kararı: paylaş ya da bekle. */
  advice: DraftAdvice | null;
  /** Bu haberden atılan tweet'ler, en çok görüntülenen önce. */
  tweets: SharedTweet[];
  /** Bizde tutma ihtimali, son haberlerin kendi arasında. Yeterli tweet yoksa null. */
  forecast: NewsForecast | null;
}

export interface NewsForecast {
  level: XForecastLevel;
  score: number;
  reasons: XReason[];
}

export interface SharedTweet {
  id: string;
  url: string;
  text: string;
  postedAt: string;
  match: TweetNewsMatch;
  /** Sayıları geldi mi; gündüz bağlanan tweet'inki gece gelir. */
  measured: boolean;
  impressions: number;
  engagements: number;
  /** Türünün ortancasının kaç katı; sayısı oturmadıysa null. */
  ratio: number | null;
}

export interface NewsCounts {
  /** Bugün gelen ve karar verilmemiş. */
  pending: number;
  /** Dünden kalan, karar verilmemiş. */
  old: number;
  /** Girdik: öyle işaretlenen ya da tweet'i atılmış olan. */
  take: number;
  /** Girmedik; dünden eski olup girilmeyen de burada. Tweet'i çıkarsa "girdik" sayılır. */
  skip: number;
  /** Masanın ilk haberi; etki bundan sonraki tweet'lerde ölçülür. */
  firstAt: string | null;
  /** En son gelen haberin zamanı; masanın çalıştığını gösterir. */
  latestAt: string | null;
}

/** Listede bir seferde gelen haber; "Daha eskiler" bu kadar artırır. */
export const NEWS_STEP = 30;
export const NEWS_MAX = 120;

/** Haber listesinin görünümleri. */
export type NewsFilter = 'pending' | 'old' | 'take' | 'skip';

export interface XDeskView {
  /** Hiç tweet yoksa ekran "veri bekleniyor" der; boş kart dizisi göstermez. */
  hasTweets: boolean;
  /** Verinin okunduğu an. */
  now: string;
  /** Gerçek bugün (haber akışı buna göre). */
  day: string;
  /** Tweet sayılarının son yazıldığı an; günde bir kez, gece. */
  updatedAt: string | null;
  /** Son ölçülen gün: gündüz bakıldığında dün. */
  latest: DaySummary;
  previous: DaySummary;
  verdict: ReturnType<typeof dayVerdict>;
  /** Son ölçülen günle biten 14 günün özeti; grafik için. */
  recent: DaySummary[];
  /** 14 gün içinde çekiliş olan günler; grafiğin altında not olarak yazar. */
  giveaways: GiveawayNote[];
  week: {
    from: string;
    to: string;
    summary: DaySummary;
    /** En çok sıçrayan: kendi türünün kaç katı. */
    best: ScoredTweet | null;
    /** En çok kişiye ulaşan. best ile aynı tweet olabilir. */
    mostViewed: ScoredTweet | null;
  };
  topics: TopicSection[];
  news: NewsItem[];
  newsCounts: NewsCounts;
  /**
   * Adreste ?acik=<id> ile istenen haber. Listeden BAĞIMSIZ çekilir: bildirim
   * günler sonra açılabilir, haber o sırada karar verilmiş ya da listenin
   * ilk 30'unun dışında kalmış olabilir. Listeye bağlıyken bildirime basınca
   * hiçbir şey açılmıyordu.
   */
  openNews: NewsItem | null;
  /**
   * Kendi tweet verimizden çıkan medyanlar. Grok gerekçesinde sayı veriyor
   * ("soru içeren gönderiler 3.915 medyan"); bunlar o sayıyı doğrulamak için.
   */
  benchmarks: Benchmark[];
  /** Haberden çıkan tweet'ler haber dışılara göre nasıl gidiyor. */
  impact: ImpactGroup[];
  /** Masanın kendi tweet'lerimizden öğrendikleri. */
  learned: XLearned | null;
}

export interface XLearned {
  sample: number;
  accuracy: XAccuracy[];
  lessons: XLesson[];
}

/** GEÇİCİ: getView'un içindeki adımların süresi (/api/ingest/hiz okur). */
export const sonOlcum: Record<string, number> = {};
async function izle<T>(ad: string, is: Promise<T> | (() => T)): Promise<T> {
  const t0 = performance.now();
  const sonuc = typeof is === 'function' ? (is as () => T)() : await is;
  sonOlcum[ad] = Math.round(performance.now() - t0);
  return sonuc;
}

export const xDeskService = {
  async getView(
    now: Date = new Date(),
    /** Hangi kararın listesi gösterilecek; varsayılan bekleyenler. */
    filter: NewsFilter = 'pending',
    openId: string | null = null,
    /** Listede kaç haber gelsin. */
    limit: number = NEWS_STEP
  ): Promise<XDeskView> {
    const db = createAdminClient();
    const today = todayTR(now);
    const windowStart = daysAgoTR(WINDOW_DAYS, now);
    const learnStart = daysAgoTR(LEARN_DAYS, now);

    const [updatedAt, tweetRows, ideaRows, weekRows, newsCounts, openNews, recentNews] =
      await Promise.all([
      // Gece yüklemesinin anı: hangi günün ölçüldüğünü bu söyler. Eskiden
      // tek başına bekleniyordu (54 ms); artık diğerleriyle birlikte geliyor,
      // haftalık satır da ona bağlı olmasın diye SON İKİ hafta çekiliyor.
      izle('a updatedAt', tweetsUpdatedAt(db)),
      izle('b allTweets', allTweets(db, learnStart)),
      // Karar verilmiş haberler listeden çıkar ama kaybolmaz: süzgeçle
      // geri gelir. "Nelerden kaçtık" sorusunun cevabı burada duruyor.
      izle('c newsList', newsList(db, filter, today, limit)),
      // Haftanın toplamı X'in kendi rakamı; tweet'lerden toplamak panelde
      // ikinci bir sayı doğuruyordu (Haftalık giriş 73.882 derken masa 74.922).
      // Silinen tweet'ler ve erişemediğimiz gösterimler yüzünden ikisi hiçbir
      // zaman birebir tutmaz; hangisinin doğru sayıldığı tek yerde kalmalı.
      db
        .from('social_weekly_metrics')
        .select('week_start, metrics')
        .eq('platform', 'X')
        .lte('week_start', weekStartOf(today))
        .order('week_start', { ascending: false })
        .limit(2),
      izle('d newsCounts', newsCountsOf(db, today)),
      openId ? newsById(db, openId) : Promise.resolve(null),
      izle('e recentNewsTexts', recentNewsTexts(db)),
    ]);

    const latestDay = updatedAt ? measuredDay(updatedAt) : today;
    // Ölçülen gün ya bugün ya dün; haftası da son iki haftadan biri.
    const weekRow = (weekRows.data ?? []).find((r) => r.week_start === weekStartOf(latestDay));

    const tweets = tweetRows;
    const scored = await izle('f scoreTweets', () => scoreTweets(tweets, now.getTime()));

    const shared = await izle('g sharedTweets', () => sharedTweets(tweets, scored));
    const model = await izle('h learn+ratePosts', () => ogren(tweets, updatedAt, now.getTime()));
    const forecastOf = await izle('i newsForecaster', () => newsForecaster(model, recentNews));
    const toItem = (r: Record<string, unknown>) => toNewsItem(r, shared, forecastOf);

    const recentDays = Array.from({ length: RECENT_DAYS }, (_, i) => addDaysISO(latestDay, i - RECENT_DAYS + 1));
    const recent: DaySummary[] = recentDays.map((d) => daySummary(tweets, d));
    // Günün iyi gidip gitmediğine çekiliş karar vermesin.
    const plain = tweets.filter((t) => !isGiveaway(t));
    const organic = (d: string) => daySummary(plain, d);

    const latest = daySummary(tweets, latestDay);
    // Yükleme gün bitmeden yapıldıysa beklenen değer o saate göre ölçeklenir.
    const elapsed = updatedAt && trDayOf(updatedAt) === latestDay ? dayElapsed(new Date(updatedAt)) : 1;
    // Hafta Pazartesi başlar; panelin her yerinde böyle.
    const weekFrom = weekStartOf(latestDay);
    const weekTo = addDaysISO(weekFrom, 6);

    return {
      hasTweets: tweets.length > 0,
      now: now.toISOString(),
      day: today,
      updatedAt,
      latest,
      previous: daySummary(tweets, addDaysISO(latestDay, -1)),
      verdict: dayVerdict(organic(latestDay), recentDays.map(organic), elapsed),
      giveaways: giveawayNotes(tweets, recentDays[0], latestDay),
      recent,
      week: {
        from: weekFrom,
        to: weekTo,
        summary: mergeWeekTotals(weekSummary(tweets, weekFrom, weekTo), weekRow?.metrics),
        best: bestTweet(scored, weekFrom, weekTo),
        mostViewed: mostViewedTweet(scored, weekFrom, weekTo),
      },
      topics: await izle('j topicSections', () => topicSections(scored)),
      news: await izle('k news.map', () => ideaRows.map(toItem)),
      newsCounts,
      openNews: openNews && toItem(openNews),
      impact: await izle('l linkImpact', () => linkImpact(scored, newsCounts.firstAt)),
      learned: model && { sample: model.sample, accuracy: model.accuracy, lessons: lessons(model) },
      benchmarks: await izle('m benchmarks', () => buildBenchmarks(
        tweets.filter((t) => trDayOf(t.posted_at) >= windowStart).map((t) => ({
          text: t.text,
          impressions: t.impressions,
          has_media: t.has_media,
          post_type: t.post_type,
        }))
      )),
    };
  },
};

/**
 * Öğrenilen model sunucuda saklanır: yalnız gece yüklemesiyle değişir
 * (ölçülmemiş tweet zaten öğrenmeye girmiyor), ama masa açıkken iki dakikada
 * bir tazelendiği için her seferinde baştan kuruluyordu — açılış başına 168 ms.
 * Anahtar yükleme anı ve tweet sayısı; ikisi de aynıysa hesap tekrarlanmaz.
 */
let ogrenilen: { anahtar: string; model: ReturnType<typeof learn> } | null = null;

function ogren(tweets: TweetRow[], updatedAt: string | null, now: number): ReturnType<typeof learn> {
  const anahtar = `${updatedAt ?? '-'}:${tweets.length}`;
  if (ogrenilen?.anahtar !== anahtar) ogrenilen = { anahtar, model: learn(ratePosts(tweets, now)) };
  return ogrenilen.model;
}

/** Haberin puanı bu kadar son haberle kıyaslanır. */
const COMPARE_NEWS = 150;

/** Tahminin okuduğu metin: atılacak tweet; yoksa başlık. */
function newsText(row: Record<string, unknown>): string {
  return parseNewsDraft(row.draft_text as string | null).tweet ?? parseHeadline(row.title as string).text;
}

async function recentNewsTexts(db: ReturnType<typeof createAdminClient>): Promise<string[]> {
  const { data } = await db.from('ideas').select('title, draft_text').eq('source', 'grok')
    .order('created_at', { ascending: false }).limit(COMPARE_NEWS);
  return (data ?? []).map(newsText);
}

type Forecaster = (row: Record<string, unknown>) => NewsForecast | null;

/** Haberin seviyesi son haberlerin içindeki yeridir: üst, orta ya da alt üçte bir. */
function newsForecaster(model: ReturnType<typeof learn>, recent: string[]): Forecaster {
  if (!model) return () => null;
  const cut = cutoffsOf(recent.map((text) => forecastTweet(text, model).score));
  return (row) => {
    const { score, reasons } = forecastTweet(newsText(row), model);
    return { level: levelOf(score, cut), score, reasons };
  };
}

/** Haber kimliğine göre, o haberden atılan tweet'ler. */
function sharedTweets(tweets: TweetRow[], scored: ScoredTweet[]): Map<string, SharedTweet[]> {
  const ratios = new Map(scored.map((t) => [t.tweet_id, t.ratio]));
  const out = new Map<string, SharedTweet[]>();
  for (const t of tweets) {
    if (!t.news_id || !t.news_match) continue;
    const list = out.get(t.news_id) ?? [];
    list.push({
      id: t.tweet_id, url: t.tweet_url, text: withoutMediaLink(t.text, t.has_media), postedAt: t.posted_at,
      match: t.news_match, measured: t.impressions != null, impressions: t.impressions ?? 0, engagements: engagementOf(t), ratio: ratios.get(t.tweet_id) ?? null,
    });
    out.set(t.news_id, list.sort((a, b) => b.impressions - a.impressions));
  }
  return out;
}

/** Gece yüklemesinin son yazdığı an; gündüz elle bağlanan tweet yükleme sayılmaz. */
async function tweetsUpdatedAt(db: ReturnType<typeof createAdminClient>): Promise<string | null> {
  const { data } = await db.from('x_posts').select('updated_at').eq('source', 'grok').order('updated_at', { ascending: false }).limit(1).maybeSingle();
  return (data?.updated_at as string | undefined) ?? null;
}

/** Haftanın toplamı: günlük özetlerin toplamı, aynı gün sınırıyla. */
function weekSummary(tweets: TweetRow[], from: string, to: string): DaySummary {
  let day = from;
  const total: DaySummary = { day: from, tweets: 0, impressions: 0, engagements: 0 };
  while (day <= to) {
    const d = daySummary(tweets, day);
    total.tweets += d.tweets;
    total.impressions += d.impressions;
    total.engagements += d.engagements;
    day = addDaysISO(day, 1);
  }
  return total;
}

/** X'in haftalık satırında kullanılabilir toplam var mı? */
function hasWeekTotals(metrics: unknown): boolean {
  if (!metrics || typeof metrics !== 'object') return false;
  const m = metrics as Record<string, unknown>;
  return typeof m.impressions === 'number';
}

/**
 * Hafta toplamını X'in kendi rakamıyla değiştirir.
 *
 * Tweet SAYISI yine tweet'lerden gelir: haftalık satırda böyle bir alan yok.
 * X'in satırı yoksa (henüz yazılmamış hafta) hesaplanan toplam kalır.
 */
function mergeWeekTotals(hesaplanan: DaySummary, metrics: unknown): DaySummary {
  if (!hasWeekTotals(metrics)) return hesaplanan;
  const m = metrics as Record<string, number>;
  return {
    ...hesaplanan,
    impressions: m.impressions,
    engagements: typeof m.engagements === 'number' ? m.engagements : hesaplanan.engagements,
  };
}

const NEWS_COLUMNS = 'id, title, source_url, draft_text, created_at, news_decision, news_decided_at';

type Db = ReturnType<typeof createAdminClient>;

/**
 * Masa kendini her gün yeniler; liste ile sayaç aynı kuralı kullanır:
 *   pending  bugün gelen, karar verilmemiş, tweet'i atılmamış
 *   old      dünden kalan, aynı şekilde
 *   take     girdik denen ya da tweet'i atılan
 *   skip     girmedik denen; dünden de eski olup girilmeyen kendiliğinden buradadır
 * Hiçbir haber silinmez.
 */
function newsIn(db: Db, filter: NewsFilter, today: string, columns: string, head = false) {
  const all = db.from('ideas').select(`${columns}, x_posts(tweet_id)`, { count: head ? 'exact' : undefined, head })
    .eq('source', 'grok').eq('status', 'OPEN');
  if (filter === 'take') return all.or('news_decision.eq.take,x_posts.not.is.null');

  const open = all.is('x_posts', null);
  const { from, yesterday } = deskDays(today);
  if (filter === 'pending') return open.is('news_decision', null).gte('created_at', from);
  if (filter === 'old') return open.is('news_decision', null).lt('created_at', from).gte('created_at', yesterday);
  return open.or(`news_decision.eq.skip,and(news_decision.is.null,created_at.lt.${yesterday})`);
}

async function newsList(db: Db, filter: NewsFilter, today: string, limit: number): Promise<Record<string, unknown>[]> {
  const { data } = await newsIn(db, filter, today, NEWS_COLUMNS).order('created_at', { ascending: false }).limit(limit);
  return (data ?? []) as unknown as Record<string, unknown>[];
}

async function newsCountsOf(db: Db, today: string): Promise<NewsCounts> {
  const count = async (filter: NewsFilter) => (await newsIn(db, filter, today, 'id', true)).count ?? 0;
  const edge = async (ascending: boolean) => {
    const { data } = await db.from('ideas').select('created_at').eq('source', 'grok').eq('status', 'OPEN')
      .order('created_at', { ascending }).limit(1).maybeSingle();
    return (data?.created_at as string | undefined) ?? null;
  };
  const [pending, old, take, skip, firstAt, latestAt] = await Promise.all([
    count('pending'), count('old'), count('take'), count('skip'), edge(true), edge(false),
  ]);
  return { pending, old, take, skip, firstAt, latestAt };
}

/** Tek haberi kimliğiyle getirir; süzgeçten bağımsızdır. */
async function newsById(
  db: ReturnType<typeof createAdminClient>,
  id: string
): Promise<Record<string, unknown> | null> {
  const { data } = await db
    .from('ideas')
    .select(NEWS_COLUMNS)
    .eq('id', id)
    .not('source', 'is', null)
    .maybeSingle();
  return data;
}

/**
 * Satırı ekrana uygun hâle getirir.
 *
 * Taslağın tamamı gider: masada haber seçilince sunucuya sormadan, anında
 * yanda açılıyor (bir taslak ~1,5 KB, otuz haber ~45 KB).
 */
function toNewsItem(row: Record<string, unknown>, shared: Map<string, SharedTweet[]>, forecastOf: Forecaster): NewsItem {
  const draft = (row.draft_text as string | null) ?? null;
  const parsed = parseNewsDraft(draft);
  return {
    id: row.id as string,
    title: row.title as string,
    sourceUrl: (row.source_url as string | null) ?? null,
    draftText: draft,
    createdAt: row.created_at as string,
    decision: (row.news_decision as NewsDecision | null) ?? null,
    decidedAt: (row.news_decided_at as string | null) ?? null,
    confidence: parsed.confidence,
    advice: parsed.advice,
    tweets: shared.get(row.id as string) ?? [],
    forecast: forecastOf(row),
  };
}

/**
 * Penceredeki BÜTÜN tweet'ler, sayfa sayfa.
 *
 * Supabase tek istekte en fazla 1000 satır döndürüyor ve bu sessizce oluyor:
 * 1.076 tweet'in 76'sı bütün hesapların (günlük toplam, konu katları,
 * ölçütler) dışında kalıyordu. Veri büyüdükçe kayıp da büyürdü.
 */
export async function allTweets(
  db: ReturnType<typeof createAdminClient>,
  windowStart: string
): Promise<TweetRow[]> {
  const SAYFA = 1000;
  const hepsi: TweetRow[] = [];
  // Sayfalar sırayla. Önce sayıp hepsini birlikte çekmeyi de denedik
  // (26 Ara 2026): sayma sorgusunun kendisi bir gidiş-dönüş olduğu için
  // 180 günde iki sayfa eden veride kazanç çıkmadı (1.007 ms / 991 ms).
  for (let bas = 0; ; bas += SAYFA) {
    const { data, error } = await db
      .from('x_posts')
      .select(
        'tweet_id, tweet_url, text, posted_at, post_type, is_thread, has_media, media_type, impressions, likes, replies, reposts, quotes, bookmarks, news_id, news_match'
      )
      // Pencere TR gününe göre.
      .gte('posted_at', `${windowStart}T00:00:00+03:00`)
      .order('posted_at', { ascending: false })
      .range(bas, bas + SAYFA - 1);
    if (error) break;
    hepsi.push(...((data ?? []) as TweetRow[]));
    if (!data || data.length < SAYFA) break;
  }
  return hepsi;
}
