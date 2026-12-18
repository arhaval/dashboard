/**
 * Pano kartı ↔ yayınlanan video eşleştirmesi. Saf katman; okuma ve yazma
 * `content-match.service.ts`'te.
 *
 * Instagram: karttaki seslendirme metni, Reels'in yazıya dökülmüş sesiyle
 * karşılaştırılır. Ölçü sıralı üç kelimelik parçalardır: aynı cümleyi
 * okuyan iki metin çok parça paylaşır, yalnız aynı konudan söz eden iki metin
 * neredeyse hiç paylaşmaz (denemede doğru eşler 0,48–0,97, en yüksek yanlış 0,25).
 *
 * YouTube Shorts: sesi dökülemiyor (ek izin ister). Aynı video Reels'le
 * birlikte paylaşıldığı için Reels'in ikizi aranır: süresi bir buçuk saniye
 * içinde, yayını üç gün içinde olan tek Short.
 */

import { normalize } from '@/lib/topic-suggest';

/** Bu orandan az ortak parça eşleşme sayılmaz. */
export const MATCH_MIN_SCORE = 0.35;
/** Bundan kısa metin güvenilir eşleşmez (başlık ya da tek cümle). */
const MATCH_MIN_SHINGLES = 20;
/** Video kart açılmadan biraz önce de paylaşılmış olabilir; daha eskisi başka içeriktir. */
export const MATCH_GRACE_DAYS = 2;
/**
 * Aynı metnin birden çok paylaşımı (deneme Reels'i + asıl paylaşım): puanı bu
 * kadar yakın olanlardan en çok izlenen asıldır. Deneme Reels'i yüzlerde kalır.
 */
const MATCH_TIE = 0.05;
/** Reels ↔ Shorts ikizi: süre ve yayın farkı sınırı. */
export const TWIN_MAX_SECONDS_DIFF = 1.5;
export const TWIN_MAX_DAYS = 3;

const DAY_MS = 86_400_000;

/** Sıralı üç kelimelik parçalar (Türkçe harfler sadeleşir, noktalama düşer). */
export function shingles(text: string): Set<string> {
  const words = normalize(text).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  const out = new Set<string>();
  for (let i = 0; i + 2 < words.length; i += 1) out.add(`${words[i]} ${words[i + 1]} ${words[i + 2]}`);
  return out;
}

/** Ortak parça oranı: kısa metnin parçalarının kaçı uzun metinde de var. */
export function textOverlap(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  const [small, big] = a.size <= b.size ? [a, b] : [b, a];
  let shared = 0;
  for (const s of small) if (big.has(s)) shared += 1;
  return shared / small.size;
}

/** Instagram bağlantısındaki kısa kod (`/reel/XYZ/`, `/p/XYZ/`). */
export function shortcodeOf(permalink: string | null | undefined): string | null {
  return permalink?.match(/\/(?:reel|reels|p|tv)\/([^/?#]+)/)?.[1] ?? null;
}

export interface MatchCard {
  text: string;
  /** Kartın açıldığı an; bundan çok önce paylaşılan video bu kartın değildir. */
  createdAt: string;
}

export interface MatchReel {
  shortcode: string;
  transcript: string;
  publishedAt: string;
  views: number | null;
}

export interface ReelMatch<R extends MatchReel> {
  reel: R;
  score: number;
}

/** Kartın Reels'i: en yüksek ortak parça; birden çok paylaşımda en çok izlenen. Yoksa null. */
export function bestReelFor<R extends MatchReel>(card: MatchCard, reels: R[]): ReelMatch<R> | null {
  const mine = shingles(card.text);
  if (mine.size < MATCH_MIN_SHINGLES) return null;
  const earliest = Date.parse(card.createdAt) - MATCH_GRACE_DAYS * DAY_MS;

  const scored = reels
    .filter((r) => Date.parse(r.publishedAt) >= earliest)
    .map((reel) => ({ reel, score: textOverlap(mine, shingles(reel.transcript)) }))
    .filter((m) => m.score >= MATCH_MIN_SCORE);
  if (scored.length === 0) return null;

  const top = Math.max(...scored.map((m) => m.score));
  return scored
    .filter((m) => top - m.score <= MATCH_TIE)
    .sort((a, b) => (b.reel.views ?? 0) - (a.reel.views ?? 0) || Date.parse(a.reel.publishedAt) - Date.parse(b.reel.publishedAt))[0];
}

export interface TwinVideo {
  videoId: string;
  publishedAt: string;
  durationSeconds: number | null;
}

/** Reels'in YouTube Shorts ikizi: süresi ve yayın günü en yakın olan, sınır içindeyse. */
export function youtubeTwin<V extends TwinVideo>(
  reel: { publishedAt: string; durationSeconds: number | null },
  videos: V[],
): V | null {
  if (reel.durationSeconds == null) return null;
  const at = Date.parse(reel.publishedAt);
  const fits = videos
    .filter((v) => v.durationSeconds != null)
    .map((v) => ({
      v,
      seconds: Math.abs((v.durationSeconds as number) - (reel.durationSeconds as number)),
      days: Math.abs(Date.parse(v.publishedAt) - at) / DAY_MS,
    }))
    .filter((x) => x.seconds <= TWIN_MAX_SECONDS_DIFF && x.days <= TWIN_MAX_DAYS)
    .sort((a, b) => a.seconds - b.seconds || a.days - b.days);
  return fits[0]?.v ?? null;
}

/** Kartta gösterilen sonuç: platform başına bir satır. */
export interface CardResult {
  platform: 'INSTAGRAM' | 'YOUTUBE';
  url: string;
  publishedAt: string;
  views: number | null;
  /** İzlenme / aynı türün son bir yıllık ortancası. Video 14 günden yeniyse null (henüz oturmadı). */
  ratio: number | null;
  /** Instagram Reels: ilk 3 saniyede kaydırıp geçenlerin yüzdesi. */
  skipRate: number | null;
  /** Videonun ortalama yüzde kaçı izlendi. */
  watchPct: number | null;
}
