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
  reels: ['reach', 'saved', 'shares', 'ig_reels_avg_watch_time', 'ig_reels_video_view_total_time', 'reels_skip_rate'],
  // Takipçi ve profil ziyareti Reels'te API'de yok (denendi 2026-12-18).
  post: ['reach', 'saved', 'shares', 'follows', 'profile_visits'],
  carousel: ['reach', 'saved', 'shares', 'follows', 'profile_visits'],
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
  total_watch_seconds: number | null;
  skip_rate: number | null;
  follows: number | null;
  profile_visits: number | null;
}

const num = (v: number | undefined): number | null => (v == null || !Number.isFinite(v) ? null : v);
const round1 = (v: number) => Math.round(v * 10) / 10;

export function igInsightColumns(values: Record<string, number>): IgInsightColumns {
  const watch = num(values.ig_reels_avg_watch_time);
  const total = num(values.ig_reels_video_view_total_time);
  return {
    reach: num(values.reach),
    saves: num(values.saved),
    shares: num(values.shares),
    avg_watch_seconds: watch == null ? null : round1(watch / MS_PER_SECOND),
    total_watch_seconds: total == null ? null : Math.round(total / MS_PER_SECOND),
    skip_rate: num(values.reels_skip_rate),
    follows: num(values.follows),
    profile_visits: num(values.profile_visits),
  };
}

export interface YtInsightColumns {
  avg_view_seconds: number | null;
  avg_view_pct: number | null;
  engaged_views: number | null;
  shares: number | null;
  subscribers_gained: number | null;
}

export function ytInsightColumns(values: Record<string, number>): YtInsightColumns {
  const pct = num(values.averageViewPercentage);
  return {
    avg_view_seconds: num(values.averageViewDuration),
    avg_view_pct: pct == null ? null : round1(pct),
    engaged_views: num(values.engagedViews),
    shares: num(values.shares),
    subscribers_gained: num(values.subscribersGained),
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
  // Sayıdan sonraki nokta ("FACEIT'in 6. seviyesi") cümle sonu sayılmaz.
  const sentence = text.split(/(?<=(?<!\d)[.!?…]|[!?…])\s/)[0];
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

/** Açılış kanıtı: geçme oranı oturmuş sayılması için gereken yaş. */
export const HOOK_MIN_AGE_DAYS = 3;
/** Motor'a verilen iyi ve kötü örnek sayısı. */
export const HOOK_EXAMPLE_COUNT = 8;
const HOOK_MIN_WORDS = 3;
const TURKISH_HINT = /[a-zçğıöşü]/i;

export interface HookRow {
  transcript: string | null;
  skipRate: number | null;
  publishedAt: string | null;
}

export interface HookExample { opening: string; skipRate: number }

export interface HookEvidence {
  /** Kaç Reels'e dayanıyor. */
  sample: number;
  medianSkip: number;
  good: HookExample[];
  bad: HookExample[];
}

/**
 * Ölçülmüş açılışlar: en az ve en çok geçilen Reels'lerin ilk cümlesi.
 * Aynı açılış birden çok kez paylaşıldıysa ortanca oranıyla tek satır olur.
 * Yeterli veri yoksa null; Motor o zaman bölümü hiç görmez.
 */
export function hookEvidence(rows: HookRow[], now: number = Date.now(), count: number = HOOK_EXAMPLE_COUNT): HookEvidence | null {
  const byOpening = new Map<string, number[]>();
  for (const r of rows) {
    if (r.skipRate == null || !r.publishedAt) continue;
    if ((now - Date.parse(r.publishedAt)) / DAY_MS < HOOK_MIN_AGE_DAYS) continue;
    const opening = openingLine(r.transcript);
    if (!opening || opening.split(' ').length < HOOK_MIN_WORDS || !TURKISH_HINT.test(opening)) continue;
    byOpening.set(opening, [...(byOpening.get(opening) ?? []), r.skipRate]);
  }
  const medianOf = (v: number[]) => {
    const s = [...v].sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  };
  const list = [...byOpening].map(([opening, rates]) => ({ opening, skipRate: round1(medianOf(rates)) }))
    .sort((a, b) => a.skipRate - b.skipRate);
  if (list.length < count * 2) return null;
  return {
    sample: list.length,
    medianSkip: round1(medianOf(list.map((h) => h.skipRate))),
    good: list.slice(0, count),
    bad: list.slice(-count).reverse(),
  };
}

/**
 * MP4 süresi (sn): dosyadaki `mvhd` kutusundan. Instagram API video süresini
 * vermiyor; döküm için indirilen dosyadan okunur. Bulunamazsa null.
 */
export function mp4DurationSeconds(buf: Uint8Array): number | null {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  for (let i = 4; i + 32 <= buf.length; i += 1) {
    // 'mvhd' = 0x6d 0x76 0x68 0x64
    if (buf[i] !== 0x6d || buf[i + 1] !== 0x76 || buf[i + 2] !== 0x68 || buf[i + 3] !== 0x64) continue;
    const version = buf[i + 4];
    const timescale = version === 1 ? view.getUint32(i + 24) : view.getUint32(i + 16);
    const duration = version === 1
      ? view.getUint32(i + 28) * 2 ** 32 + view.getUint32(i + 32)
      : view.getUint32(i + 20);
    if (!timescale || !duration) return null;
    return round1(duration / timescale);
  }
  return null;
}

/** İzlenme eğrisinin bir noktası: videonun `at` kesrinde izleyicinin `watch` oranı kalıyor. */
export interface RetentionPoint {
  at: number;
  watch: number;
  /** YouTube'un benzer uzunluktaki videolara göre puanı (0–1, 0,5 ortalama). */
  relative: number | null;
}

const round3 = (v: number) => Math.round(v * 1000) / 1000;

/** YouTube audienceRetention satırları → eğri. Sütun sırası başlıklardan okunur. */
export function retentionCurve(headers: string[], rows: unknown[][]): RetentionPoint[] {
  const iAt = headers.indexOf('elapsedVideoTimeRatio');
  const iWatch = headers.indexOf('audienceWatchRatio');
  const iRel = headers.indexOf('relativeRetentionPerformance');
  if (iAt < 0 || iWatch < 0) return [];
  return rows
    .map((r) => ({
      at: round3(Number(r[iAt])),
      watch: round3(Number(r[iWatch])),
      relative: iRel < 0 || r[iRel] == null ? null : round3(Number(r[iRel])),
    }))
    .filter((p) => Number.isFinite(p.at) && Number.isFinite(p.watch))
    .sort((a, b) => a.at - b.at);
}

/** Eğride `at` kesrindeki (ya da hemen önceki) noktanın izleyici oranı. */
export function retentionAt(curve: RetentionPoint[], at: number): number | null {
  let found: number | null = null;
  for (const p of curve) {
    if (p.at > at) break;
    found = p.watch;
  }
  return found;
}
