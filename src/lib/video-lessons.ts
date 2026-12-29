/**
 * Video Masası'nın Grok'a verdiği dersler — "Ne tutuyor?"un hesaplamadığı
 * kırılımlar. Saf katman; testi `scripts/check-video-lessons.ts`.
 *
 * Yöntem "Ne tutuyor?"un aynısı: her içerik KENDİ formatının ortancasına
 * bölünür (kat), grubun katı içeriklerinin ORTANCASIDIR ve en az `MIN_GROUP`
 * içerik olmadan sonuç sayılmaz. Az örneklemli grup "yetersiz" olarak döner,
 * gizlenmez: Grok neyin bilinmediğini de görmeli.
 */

import { CONTENT_TOPICS } from '@/constants/content-topics';
import { MIN_GROUP, median, mentionsTopic, type PerfItem } from '@/lib/what-works';

/** Süre bandları: kısa Reels'ten uzun videoya. */
export const DURATION_BANDS = [
  { key: 'u30',    label: '30 saniyeden kısa', max: 30 },
  { key: 's30_60', label: '30-60 saniye',      max: 60 },
  { key: 's60_90', label: '60-90 saniye',      max: 90 },
  { key: 's90_180', label: '90 saniye - 3 dakika', max: 180 },
  { key: 'd3_10',  label: '3-10 dakika',       max: 600 },
  { key: 'd10',    label: '10 dakikadan uzun', max: Infinity },
] as const;

export type DurationBandKey = (typeof DURATION_BANDS)[number]['key'];

export const bandOf = (seconds: number): DurationBandKey =>
  (DURATION_BANDS.find((b) => seconds <= b.max) ?? DURATION_BANDS[DURATION_BANDS.length - 1]).key;

/** Süresi bilinen içerik; `PerfItem`in üstüne süre ve katı. */
export interface TimedItem extends PerfItem {
  durationSeconds: number | null;
  ratio: number;
}

export interface BandStat {
  key: DurationBandKey;
  label: string;
  count: number;
  /** Grubun katı: içeriklerinin ortancası. Yetersiz örneklemde null. */
  ratio: number | null;
  enough: boolean;
}

/**
 * Hangi süre bandı tutuyor. Süresi bilinmeyen içerik bandlara GİRMEZ:
 * bilinmeyeni bir banda saymak o bandı kirletir.
 */
export function durationBands(items: TimedItem[]): BandStat[] {
  return DURATION_BANDS.map((b) => {
    const list = items.filter((i) => i.durationSeconds != null && bandOf(i.durationSeconds) === b.key);
    const enough = list.length >= MIN_GROUP;
    return {
      key: b.key,
      label: b.label,
      count: list.length,
      ratio: enough ? median(list.map((i) => i.ratio)) : null,
      enough,
    };
  }).filter((b) => b.count > 0);
}

export interface TopicCoverage {
  topic: string;
  count: number;
}

/**
 * Son `days` günde hangi konular işlendi. Grok aynı konuyu üst üste
 * getirmesin diye; yasak listesi değil, doluluk raporu.
 */
export function coveredTopics(items: PerfItem[], days: number, now: number = Date.now()): TopicCoverage[] {
  const since = now - days * 86_400_000;
  const recent = items.filter((i) => Date.parse(i.publishedAt) >= since);
  return CONTENT_TOPICS
    .map((t) => ({ topic: t.label, count: recent.filter((i) => mentionsTopic(i.text, t)).length }))
    .filter((t) => t.count > 0)
    .sort((a, b) => b.count - a.count);
}

/**
 * Hakkında yeterli veri OLMAYAN konular: Grok buraya içerik üretirse
 * öğrenme boşluğu kapanır. "Tutmuyor" demek değil — "bilmiyoruz" demek.
 */
export function thinTopics(items: PerfItem[]): TopicCoverage[] {
  return CONTENT_TOPICS
    .map((t) => ({ topic: t.label, count: items.filter((i) => mentionsTopic(i.text, t)).length }))
    .filter((t) => t.count < MIN_GROUP)
    .sort((a, b) => a.count - b.count);
}

export interface OpeningStat {
  label: string;
  count: number;
  ratio: number | null;
  enough: boolean;
}

/**
 * Açılış biçimi: ilk cümlenin uzunluğu tutuyor mu.
 *
 * YALNIZ seslendirmesi yazıya dökülmüş içerikten hesaplanır. YouTube'da
 * döküm neredeyse yok (Shorts 7/119, uzun 2/37 — 2026-12-30), bu yüzden
 * bugün pratikte Instagram Reels'in dersidir; `scope` bunu söyler.
 */
export function openingStats(
  items: { ratio: number; opening: string | null }[],
  good: { min: number; max: number }
): OpeningStat[] {
  const sayili = items.filter((i) => i.opening && i.opening.trim().length > 0);
  const kelime = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;
  const gruplar: { label: string; test: (n: number) => boolean }[] = [
    { label: `Kısa açılış (${good.min} kelimeden az)`, test: (n) => n < good.min },
    { label: `Dengeli açılış (${good.min}-${good.max} kelime)`, test: (n) => n >= good.min && n <= good.max },
    { label: `Uzun açılış (${good.max} kelimeden çok)`, test: (n) => n > good.max },
  ];
  return gruplar.map((g) => {
    const list = sayili.filter((i) => g.test(kelime(i.opening as string)));
    const enough = list.length >= MIN_GROUP;
    return { label: g.label, count: list.length, ratio: enough ? median(list.map((i) => i.ratio)) : null, enough };
  }).filter((g) => g.count > 0);
}

export interface SubscriberDriver {
  title: string;
  url: string | null;
  gained: number;
  views: number;
}

/**
 * Takipçi/abone kazandıran içerikler.
 *
 * YALNIZ YouTube: Instagram Reels için Meta `follows` vermiyor (144 Reels'in
 * hepsinde boş, 2026-12-30). Reels'i buraya sıfırla eklemek "takipçi
 * getirmiyor" yanılgısı doğururdu.
 */
export function subscriberDrivers(
  rows: { title: string; url: string | null; gained: number | null; views: number }[],
  limit: number
): SubscriberDriver[] {
  return rows
    .filter((r): r is SubscriberDriver => r.gained != null && r.gained > 0)
    .sort((a, b) => b.gained - a.gained)
    .slice(0, limit);
}
