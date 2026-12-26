/**
 * "Ne tutuyor?": son bir yılın içeriklerinden tutan ve tutmayan konu, tür ve
 * formatlar. Saf katman; veriyi İçerik Performansı sayfası verir.
 * Testi `scripts/check-what-works.ts`.
 *
 * Ölçü: her içeriğin izlenmesi, aynı formatın (ör. Instagram Reels) ortancasına
 * bölünür → "kat". Bir grubun katı, içeriklerinin katlarının ortancasıdır.
 * İzlenmesi oturmamış içerik (14 günden yeni) sayılmaz; canlı yayın girmez.
 */

import { CONTENT_TOPICS, TOPIC_GROUP_LABELS, type ContentTopic } from '@/constants/content-topics';
import { normalize } from '@/lib/topic-suggest';

export type PerfKind = 'yt_short' | 'yt_video' | 'ig_reels' | 'ig_post' | 'ig_carousel';

export const PERF_KIND_LABELS: Record<PerfKind, string> = {
  yt_short: 'YouTube Shorts',
  yt_video: 'YouTube video',
  ig_reels: 'Instagram Reels',
  ig_post: 'Instagram gönderi',
  ig_carousel: 'Instagram karusel',
};

export interface PerfItem {
  id: string;
  title: string;
  /** Konu aranacak metin: başlık ya da açıklamanın tamamı. */
  text: string;
  views: number;
  kind: PerfKind;
  /** İçerik türü adı ("Analiz/Tartışma"); "Genel" gruplanmaz. */
  genre: string | null;
  publishedAt: string;
  url: string | null;
}

/** İzlenmesi oturmuş sayılmak için gereken yaş. */
export const MIN_AGE_DAYS = 14;
/** Geriye bakılan süre. */
export const WINDOW_DAYS = 365;
/** Bir grubun sonuç sayılması için gereken en az içerik. */
export const MIN_GROUP = 5;
/** "Tuttu": formatının ortancasının bu katı ve üstü. */
export const HIT_RATIO = 2;
/** "Tutmadı": formatının ortancasının bu katından az. */
export const FLOP_RATIO = 0.5;
/** Grup bu katın üstündeyse "tutan", altındaysa "tutmayan" listesine girer. */
export const WORKS_RATIO = 1.2;
export const FAILS_RATIO = 0.8;
/** En iyi / en kötü örnekler bu kadar yakın tarihten seçilir. */
export const EXAMPLE_DAYS = 90;
export const EXAMPLE_COUNT = 5;

const DAY_MS = 86_400_000;
const GENERIC_GENRE = 'Genel';

export interface GroupStat {
  key: string;
  label: string;
  /** "Oyuncu", "Takım", "Turnuva", "Tema" ya da "Tür". */
  group: string;
  count: number;
  ratio: number;
  hitRate: number;
}

export interface FormatStat {
  kind: PerfKind;
  label: string;
  count: number;
  medianViews: number;
  hitRate: number;
  flopRate: number;
}

export interface Example {
  id: string;
  title: string;
  kind: PerfKind;
  views: number;
  ratio: number;
  url: string | null;
}

export interface WhatWorks {
  total: number;
  works: GroupStat[];
  fails: GroupStat[];
  formats: FormatStat[];
  best: Example[];
  worst: Example[];
}

/** Kat yazımı: "2,1×", birin altında iki hane ("0,55×"). */
export function formatRatio(r: number): string {
  return `${r.toLocaleString('tr-TR', { maximumFractionDigits: r < 1 ? 2 : 1 })}×`;
}

/** Tek içeriğin katı: tuttu (≥ 1,2), tutmadı (≤ 0,8), ortada. */
export function ratioVerdict(r: number): 'works' | 'fails' | 'even' {
  if (r >= WORKS_RATIO) return 'works';
  if (r <= FAILS_RATIO) return 'fails';
  return 'even';
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

const SHORT_TERM = 4;

/** Metin konuya değiyor mu: terim kelime başından; kısa terim tam kelime. */
/**
 * Metni konu aramasına hazırlar. Aynı metin birçok konuya karşı sınanıyor;
 * normalleştirme pahalı olduğu için bir kez yapılıp saklanır.
 *
 * Ölçüm (2026-12-26): 1.065 tweet × 25 konu, her çağrıda yeniden
 * normalleştirilince 173 ms sürüyordu — X Masası'nın en yavaş ikinci işi.
 */
export function prepareForTopics(text: string): string {
  return ` ${normalize(text).replace(/[^a-z0-9]+/g, ' ')} `;
}

/** Hazırlanmış metin konuya değiyor mu. */
export function preparedMentionsTopic(prepared: string, topic: Pick<ContentTopic, 'terms'>): boolean {
  return topic.terms.some((term) =>
    term.length <= SHORT_TERM ? prepared.includes(` ${term} `) : prepared.includes(` ${term}`)
  );
}

export function mentionsTopic(text: string, topic: Pick<ContentTopic, 'terms'>): boolean {
  return preparedMentionsTopic(prepareForTopics(text), topic);
}

interface Rated extends PerfItem { ratio: number }

function groupStat(key: string, label: string, group: string, rated: Rated[]): GroupStat | null {
  if (rated.length < MIN_GROUP) return null;
  const ratios = rated.map((r) => r.ratio);
  return { key, label, group, count: rated.length, ratio: median(ratios), hitRate: ratios.filter((r) => r >= HIT_RATIO).length / rated.length };
}

const toExample = (r: Rated): Example => ({ id: r.id, title: r.title, kind: r.kind, views: r.views, ratio: r.ratio, url: r.url });

export function whatWorks(items: PerfItem[], now: number = Date.now()): WhatWorks {
  const mature = items.filter((i) => {
    const age = (now - Date.parse(i.publishedAt)) / DAY_MS;
    return age >= MIN_AGE_DAYS && age <= WINDOW_DAYS;
  });

  const byKind = new Map<PerfKind, PerfItem[]>();
  for (const i of mature) byKind.set(i.kind, [...(byKind.get(i.kind) ?? []), i]);
  const medians = new Map([...byKind].map(([k, list]) => [k, median(list.map((i) => i.views))]));
  const rated: Rated[] = mature
    .filter((i) => (medians.get(i.kind) ?? 0) > 0)
    .map((i) => ({ ...i, ratio: i.views / (medians.get(i.kind) as number) }));

  const groups: GroupStat[] = [];
  for (const topic of CONTENT_TOPICS) {
    const s = groupStat(topic.key, topic.label, TOPIC_GROUP_LABELS[topic.group], rated.filter((r) => mentionsTopic(r.text, topic)));
    if (s) groups.push(s);
  }
  const genres = new Set(rated.map((r) => r.genre).filter((g): g is string => Boolean(g) && g !== GENERIC_GENRE));
  for (const genre of genres) {
    const s = groupStat(`tur:${genre}`, genre, 'Tür', rated.filter((r) => r.genre === genre));
    if (s) groups.push(s);
  }

  const formats: FormatStat[] = [...byKind.keys()].map((kind) => {
    const list = rated.filter((r) => r.kind === kind);
    return {
      kind,
      label: PERF_KIND_LABELS[kind],
      count: list.length,
      medianViews: medians.get(kind) ?? 0,
      hitRate: list.length ? list.filter((r) => r.ratio >= HIT_RATIO).length / list.length : 0,
      flopRate: list.length ? list.filter((r) => r.ratio < FLOP_RATIO).length / list.length : 0,
    };
  }).sort((a, b) => b.count - a.count);

  const recent = rated.filter((r) => (now - Date.parse(r.publishedAt)) / DAY_MS <= EXAMPLE_DAYS).sort((a, b) => b.ratio - a.ratio);

  return {
    total: rated.length,
    works: groups.filter((g) => g.ratio >= WORKS_RATIO).sort((a, b) => b.ratio - a.ratio),
    fails: groups.filter((g) => g.ratio <= FAILS_RATIO).sort((a, b) => a.ratio - b.ratio),
    formats,
    best: recent.slice(0, EXAMPLE_COUNT).map(toExample),
    worst: recent.slice(-EXAMPLE_COUNT).reverse().map(toExample),
  };
}
