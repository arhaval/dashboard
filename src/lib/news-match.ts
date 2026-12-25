/**
 * Haber ↔ atılan tweet eşleştirmesi. Saf katman; okuma ve yazma
 * `news-match.service.ts`'te. Testi `scripts/check-news-match.ts`.
 *
 * Ölçü ortak kelimelerdir, ama her kelime aynı ağırlıkta değil: "mo0N" iki
 * metni bağlar, "HLTV" ya da "oldu" bağlamaz. Ağırlık, kelimenin bütün
 * tweet'lerimizde ne kadar seyrek geçtiğidir.
 */

import { median } from '@/lib/what-works';

const HOUR_MS = 3_600_000;

/** Grok haberi biz attıktan biraz sonra da getirebiliyor. */
export const MATCH_BEFORE_HOURS = 3;
/** Haber bundan sonra atılmışsa büyük ihtimalle başka bir gelişmedir. */
export const MATCH_AFTER_HOURS = 48;
/** Tweet'in ağırlığının en az bu kadarı haberde de geçmeli. */
export const MATCH_MIN_SCORE = 0.35;
/** Ya da haber başlığının en az bu kadarı tweet'te geçmeli (kendi sözümüzle yazılan). */
export const MATCH_MIN_TITLE = 0.45;
/** Tweet, hazır metnin sıralı parçalarının bu kadarını taşıyorsa metin Grok'undur. */
export const DRAFT_MIN_OVERLAP = 0.5;

export type NewsLink = 'draft' | 'story';

export interface MatchNews {
  id: string;
  createdAt: string;
  title: string;
  /** Özet ve hazır tweet. */
  body: string;
  draftTweet: string | null;
}

export interface MatchTweet {
  text: string;
  postedAt: string;
}

export interface NewsMatch {
  newsId: string;
  link: NewsLink;
  score: number;
}

/** Karşılaştırılan kelimeler: adres ve kesme işaretinden sonraki ek düşer. */
export function matchWords(text: string): string[] {
  return tokens(text).map((w) => w.toLocaleLowerCase('tr'));
}

function tokens(text: string): string[] {
  return text
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[’'`´]\p{L}+/gu, ' ')
    .replace(/[^\p{L}\p{N}.\s]/gu, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^\.+|\.+$/g, ''))
    .filter((w) => w.length > 2 || /\d/.test(w));
}

export type WordWeight = (word: string) => number;

/** Oyuncu, takım, turnuva adı: büyük harf ya da harfle karışık rakam taşır (mo0N, s1mple). */
const isName = (w: string) => /\p{Lu}/u.test(w) || (/\d/.test(w) && /\p{L}/u.test(w));

/** Metnin en seyrek adları (eşitse hepsi): metnin kimi anlattığı. */
function subjects(text: string, weight: WordWeight): string[] {
  const names = tokens(text).filter(isName).map((w) => w.toLocaleLowerCase('tr'));
  const top = Math.max(...names.map(weight));
  return names.filter((w) => weight(w) === top);
}

/** Kelimenin seyrekliği (idf). Hiç geçmemiş kelime en ağırıdır. */
export function buildWeights(texts: string[]): WordWeight {
  const seen = new Map<string, number>();
  for (const t of texts) for (const w of new Set(matchWords(t))) seen.set(w, (seen.get(w) ?? 0) + 1);
  const total = texts.length + 1;
  return (w) => Math.log(total / ((seen.get(w) ?? 0) + 1)) + 0.1;
}

/** `part` ağırlığının ne kadarı `whole` içinde geçiyor, 0–1. */
function covered(part: Set<string>, whole: Set<string>, weight: WordWeight): number {
  let all = 0;
  let shared = 0;
  for (const w of part) {
    all += weight(w);
    if (whole.has(w)) shared += weight(w);
  }
  return all > 0 ? shared / all : 0;
}

function sequences(text: string): Set<string> {
  const w = matchWords(text);
  return new Set(w.slice(2).map((_, i) => `${w[i]} ${w[i + 1]} ${w[i + 2]}`));
}

/** Tweet, Grok'un hazır metniyle mi atılmış. */
export function isDraftText(tweet: string, draft: string | null): boolean {
  if (!draft) return false;
  const mine = sequences(tweet);
  const theirs = sequences(draft);
  const small = Math.min(mine.size, theirs.size);
  if (small === 0) return false;
  let shared = 0;
  for (const s of mine) if (theirs.has(s)) shared += 1;
  return shared / small >= DRAFT_MIN_OVERLAP;
}

/** Tweet'in haberi: süre içinde kalanlardan en çok örtüşen. Emin değilse null. */
export function matchTweet(tweet: MatchTweet, news: MatchNews[], weight: WordWeight): NewsMatch | null {
  const words = new Set(matchWords(tweet.text));
  const about = subjects(tweet.text, weight);
  const posted = Date.parse(tweet.postedAt);
  let best: NewsMatch | null = null;

  for (const n of news) {
    const hours = (posted - Date.parse(n.createdAt)) / HOUR_MS;
    if (hours < -MATCH_BEFORE_HOURS || hours > MATCH_AFTER_HOURS) continue;
    const title = new Set(matchWords(n.title));
    const all = new Set([...title, ...matchWords(n.body)]);
    const byText = covered(words, all, weight);
    const byTitle = covered(title, words, weight);
    if (byText < MATCH_MIN_SCORE && byTitle < MATCH_MIN_TITLE) continue;
    const link: NewsLink = isDraftText(tweet.text, n.draftTweet) ? 'draft' : 'story';
    // "HLTV Top 20 … oyuncusu" kalıbı aynı, oyuncu başka: kimse ortak değilse aynı haber değildir.
    const theirs = subjects(n.title, weight);
    const sameSubject = theirs.length === 0 || theirs.some((w) => words.has(w)) || about.some((w) => all.has(w));
    if (link === 'story' && !sameSubject) continue;
    const score = Math.max(byText, byTitle);
    if (!best || score > best.score) best = { newsId: n.id, score, link };
  }
  return best;
}

// ── Aynı haberin kopyası ────────────────────────────────────────────────────

/** Bundan eski haberin benzeri yeni bir gelişme sayılır. */
export const COPY_HOURS = 48;
/** Her başlığın en az bu kadarı öteki haberin içinde geçmeli. */
const COPY_MIN_TITLE = 0.6;
/** Metinler de örtüşmeli: "9z bıraktı" ile "Legacy aldı" yalnız başlıkta benzer. */
const COPY_MIN_BODY = 0.25;

export interface CopyNews extends MatchNews {
  /** Söylenti mi; söylenti kesinleşirse kopya değil, yeni gelişmedir. */
  rumour: boolean;
}

/** Yeni gelen haber masadakilerden birinin kopyasıysa onun kimliği. */
export function copyOf(fresh: CopyNews, earlier: CopyNews[], weight: WordWeight): string | null {
  const words = (n: CopyNews) => ({ title: new Set(matchWords(n.title)), all: new Set(matchWords(`${n.title}\n${n.body}`)) });
  const mine = words(fresh);
  for (const n of earlier) {
    const hours = Math.abs(Date.parse(fresh.createdAt) - Date.parse(n.createdAt)) / HOUR_MS;
    if (n.id === fresh.id || hours > COPY_HOURS || (n.rumour && !fresh.rumour)) continue;
    const theirs = words(n);
    const title = Math.min(covered(mine.title, theirs.all, weight), covered(theirs.title, mine.all, weight));
    const body = Math.min(covered(mine.all, theirs.all, weight), covered(theirs.all, mine.all, weight));
    if ((title >= COPY_MIN_TITLE && body >= COPY_MIN_BODY) || isDraftText(fresh.draftTweet ?? '', n.draftTweet)) return n.id;
  }
  return null;
}

// ── Etki ────────────────────────────────────────────────────────────────────

/** Bir grubun sayısı bundan azsa karşılaştırma sonuç sayılmaz. */
export const IMPACT_MIN = 10;

export interface ImpactGroup {
  key: 'draft' | 'story' | 'other';
  label: string;
  count: number;
  /** Tweet başına ortanca görüntülenme; hiç tweet yoksa null. */
  medianViews: number | null;
}

interface ImpactTweet {
  posted_at: string;
  post_type: string;
  impressions: number | null;
  news_match?: string | null;
}

/**
 * Masa açıldığından beri atılan, sayısı oturmuş tweet'ler üç grupta. Yanıtlar
 * girmez: çok az görüntülendikleri için karşılaştırmayı bozarlar.
 */
export function linkImpact(settled: ImpactTweet[], since: string | null): ImpactGroup[] {
  const from = since ? Date.parse(since) - MATCH_BEFORE_HOURS * HOUR_MS : Infinity;
  const pool = settled.filter((t) => t.post_type !== 'reply' && t.impressions != null && Date.parse(t.posted_at) >= from);
  const group = (key: ImpactGroup['key'], label: string, has: (m: string) => boolean): ImpactGroup => {
    const views = pool.filter((t) => has(t.news_match ?? '')).map((t) => t.impressions as number);
    return { key, label, count: views.length, medianViews: views.length ? median(views) : null };
  };
  return [
    group('draft', 'Grok\'un metniyle', (m) => m === 'draft'),
    group('story', 'Aynı haber, kendi sözümüzle', (m) => m === 'story' || m === 'manual'),
    group('other', 'Haber dışı', (m) => m === '' || m === 'rejected'),
  ];
}
