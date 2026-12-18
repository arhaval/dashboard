/**
 * İçerik başına izlenme kalitesi: hangi metrik istenir, hangi sütuna yazılır,
 * hangi içerik bu çalışmada yenilenir. Saf katman; çağıran
 * `content-insights.service`. Testi `scripts/check-content-insights.ts`.
 *
 * Giriş ölçüsü: Instagram Reels `reels_skip_rate` (ilk 3 sn'de geçenler, %),
 * YouTube `engagedViews / views` (izlemeye devam edenler).
 * Kurgu ölçüsü: ortalama izlenme süresi; YouTube'da ayrıca izlenen yüzde.
 */

/** Yeni içeriğin sayıları oturana kadar her gün yenilenir. */
export const REFRESH_DAYS = 45;
/** Aynı içeriği bu kadar saat içinde tekrar sorma. */
export const STALE_HOURS = 20;

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
const MS_PER_SECOND = 1000;

export type IgInsightKind = 'reels' | 'post' | 'carousel';

/** Medya türüne göre istenen Instagram metrikleri (denenmiş adlar). */
export const IG_INSIGHT_METRICS: Record<IgInsightKind, readonly string[]> = {
  reels: ['reach', 'saved', 'shares', 'ig_reels_avg_watch_time', 'reels_skip_rate'],
  post: ['reach', 'saved', 'shares'],
  carousel: ['reach', 'saved', 'shares'],
};

/** Toplu istek reddedilirse bu metrik çıkarılıp bir kez daha denenir. */
export const IG_OPTIONAL_METRIC = 'reels_skip_rate';

export function isIgInsightKind(t: string | null | undefined): t is IgInsightKind {
  return t === 'reels' || t === 'post' || t === 'carousel';
}

export interface IgInsightColumns {
  reach: number | null;
  saves: number | null;
  shares: number | null;
  avg_watch_seconds: number | null;
  skip_rate: number | null;
}

const num = (v: number | undefined): number | null => (v == null || !Number.isFinite(v) ? null : v);
const round1 = (v: number) => Math.round(v * 10) / 10;

export function igInsightColumns(values: Record<string, number>): IgInsightColumns {
  const watch = num(values.ig_reels_avg_watch_time);
  return {
    reach: num(values.reach),
    saves: num(values.saved),
    shares: num(values.shares),
    avg_watch_seconds: watch == null ? null : round1(watch / MS_PER_SECOND),
    skip_rate: num(values.reels_skip_rate),
  };
}

export interface YtInsightColumns {
  avg_view_seconds: number | null;
  avg_view_pct: number | null;
  engaged_views: number | null;
  shares: number | null;
}

export function ytInsightColumns(values: Record<string, number>): YtInsightColumns {
  const pct = num(values.averageViewPercentage);
  return {
    avg_view_seconds: num(values.averageViewDuration),
    avg_view_pct: pct == null ? null : round1(pct),
    engaged_views: num(values.engagedViews),
    shares: num(values.shares),
  };
}

export interface InsightCandidate {
  id: string;
  publishedAt: string | null;
  syncedAt: string | null;
}

/**
 * Bu çalışmada yenilenecekler: hiç çekilmemişler (geçmişi doldurma) ve son
 * {@link REFRESH_DAYS} günün bayatlamış içerikleri. Önce yeniler gelir; geçmiş,
 * `limit` dolana kadar yeniden eskiye doğru doldurulur.
 */
export function pickDue<T extends InsightCandidate>(items: T[], now: number, limit: number): T[] {
  const age = (i: T) => (i.publishedAt ? (now - Date.parse(i.publishedAt)) / DAY_MS : Infinity);
  const stale = (i: T) => !i.syncedAt || now - Date.parse(i.syncedAt) >= STALE_HOURS * HOUR_MS;
  const recent = items.filter((i) => age(i) <= REFRESH_DAYS && stale(i));
  const backlog = items.filter((i) => age(i) > REFRESH_DAYS && !i.syncedAt);
  const newestFirst = (a: T, b: T) => age(a) - age(b);
  return [...recent.sort(newestFirst), ...backlog.sort(newestFirst)].slice(0, limit);
}

/** Açılış: dökümün ilk cümlesi, en fazla bu kadar kelime (~3 saniyelik konuşma). */
export const OPENING_MAX_WORDS = 14;

/** Seslendirmenin açılışı: ilk cümle, uzunsa ilk {@link OPENING_MAX_WORDS} kelime. */
export function openingLine(transcript: string | null | undefined): string | null {
  const text = (transcript ?? '').replace(/\s+/g, ' ').trim();
  if (!text) return null;
  const sentence = text.split(/(?<=[.!?…])\s/)[0];
  const words = sentence.split(' ');
  return words.length > OPENING_MAX_WORDS ? `${words.slice(0, OPENING_MAX_WORDS).join(' ')}…` : sentence;
}

export interface TranscribeCandidate {
  id: string;
  publishedAt: string | null;
  /** Bizim yazdığımız metin var mı (döküm doğruluğu bunlarla ölçülür). */
  hasScript: boolean;
}

/** Yazıya dökülecekler: önce metni bizde olanlar (doğrulama), sonra yeniden eskiye. */
export function pickTranscribeDue<T extends TranscribeCandidate>(items: T[], limit: number): T[] {
  const time = (i: T) => (i.publishedAt ? Date.parse(i.publishedAt) : 0);
  return [...items]
    .sort((a, b) => Number(b.hasScript) - Number(a.hasScript) || time(b) - time(a))
    .slice(0, limit);
}
