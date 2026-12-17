/**
 * "Bu haftanın konuları": açık fikirleri kendi izlenme geçmişimizle sıralar.
 *
 * Deterministik ve saf: aynı girdi aynı sırayı verir, veritabanı bilmez.
 * Veriyi `ideaService.suggestTopics` toplar; testi `scripts/check-topic-suggest.ts`.
 *
 * Konu gücü: fikrin BAŞLIĞINDAKİ her kelime (özet bağlantı ve yan isim taşır), geçmiş içeriklerin başlık ve
 * açıklamalarında aranır. Bir kelime en az MIN_MATCHES içerikte geçiyorsa, o
 * içeriklerin "kendi türünün ortancasına göre kat"larının ortancası o kelimenin
 * gücüdür. Fikrin konu gücü, en güvenilir (en çok eşleşen) güçlü kelimesidir.
 */

/** Bir geçmiş içerik: başlık ya da açıklama, izlenme, tür. */
export interface CorpusItem {
  text: string;
  views: number;
  /** Ortancanın hesaplandığı kova: aynı türdeki içeriklerle kıyaslanır. */
  kind: string;
}

export interface IdeaForSuggest {
  id: string;
  title: string;
  created_at: string;
  up: number;
  down: number;
}

export interface TopicSignal {
  /** Eşleşen kelime, fikirde yazıldığı gibi (ör. "XANTARES"). */
  word: string;
  /** Kat: 2 = kendi türünün ortancasının iki katı. */
  ratio: number;
  /** Bu kelimeyi içeren geçmiş içerik sayısı. */
  matches: number;
  /** Bunların kaçta kaçı ortancanın iki katını geçti. */
  hitRate: number;
}

export interface TopicSuggestion {
  id: string;
  title: string;
  score: number;
  signal: TopicSignal | null;
  reason: string;
  /** Geçmişte zayıf kalan konu: önerilmez ama uyarı olarak gösterilir. */
  weak: boolean;
}

/** Bir kelimenin gücüne güvenmek için gereken en az geçmiş içerik. */
export const MIN_MATCHES = 3;
/** Bu oranın üstündeki içeriklerde geçen kelime konu değil, genel kelimedir. */
const GENERIC_SHARE = 0.5;
/** "Tuttu" eşiği: kendi türünün ortancasının bu katı. */
const HIT_RATIO = 2;
/** Konu gücü bunun altındaysa zayıf sayılır. */
export const WEAK_RATIO = 0.8;
/** Kısa kelimeler (ve, bu, ile…) eşleşmeye girmez; BÜYÜK harfli kısaltma (BBL) girer. */
const MIN_WORD = 4;
const MIN_ACRONYM = 3;
/**
 * Az örnekli kelimeyi ortalamaya çeker: (n·kat + K·1) / (n + K). 3 içerikte
 * 4 kat çıkan kelime, 50 içerikte 2 kat çıkanın önüne geçmesin.
 */
const PRIOR_WEIGHT = 5;

export const shrunkRatio = (s: TopicSignal): number => (s.matches * s.ratio + PRIOR_WEIGHT) / (s.matches + PRIOR_WEIGHT);

/** Her olumlu oy (net) puanı bu kadar artırır. */
const VOTE_WEIGHT = 0.1;
/** Önerilecek konu sayısı. */
export const SUGGEST_COUNT = 5;

/** Konu sayılmayan, her başlıkta geçebilecek kelimeler. */
const STOPWORDS = new Set([
  'olsaydi', 'olsa', 'neden', 'nasil', 'hakkinda', 'icin', 'gibi', 'daha', 'kadar', 'bile', 'sonra',
  'once', 'yine', 'artik', 'bugun', 'yarin', 'simdi', 'olan', 'olarak', 'oldu', 'oyuncu', 'oyuncular',
  'oyunculari', 'takim', 'takimi', 'kadro', 'kadrosu', 'saniyede', 'saniye', 'video', 'reels', 'short',
  'seri', 'serisi', 'bolum', 'bolumu', 'turk', 'turkiye', 'counter', 'strike', 'mac', 'maci', 'macin',
  'ilk', 'son', 'yeni', 'eski', 'buyuk', 'kucuk', 'iyi', 'kotu', 'tum', 'butun', 'her', 'hic', 'cok',
  'nedir', 'ne', 'kim', 'kimi', 'kimdir', 'yapiyor', 'zaman', 'rakamlarla', 'anlatmak',
]);

/** Türkçe harfleri sadeleştirir, kesme işaretinden sonrasını atar ("XANTARES'in" → "xantares"). */
export function normalize(s: string): string {
  return s
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
    .replace(/ç/g, 'c').replace(/ö/g, 'o').replace(/ü/g, 'u')
    .replace(/['’][a-z]*/g, '');
}

/** Fikirdeki aday kelimeler: özgün yazılışıyla, normalize karşılığıyla. */
export function candidateWords(text: string): { word: string; key: string }[] {
  const seen = new Set<string>();
  const out: { word: string; key: string }[] = [];
  for (const raw of text.split(/[^\p{L}\p{N}'’]+/u)) {
    const word = raw.replace(/['’].*$/, '');
    const key = normalize(word);
    const acronym = word.length >= MIN_ACRONYM && word === word.toLocaleUpperCase('tr') && /\p{L}/u.test(word);
    if ((key.length < MIN_WORD && !acronym) || STOPWORDS.has(key) || /^\d+$/.test(key) || seen.has(key)) continue;
    seen.add(key);
    out.push({ word, key });
  }
  return out;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

interface ScoredItem { text: string; ratio: number }

/** Her içeriğe kendi türünün ortancasına göre kat verir. */
export function scoreCorpus(items: CorpusItem[]): ScoredItem[] {
  const byKind = new Map<string, number[]>();
  for (const it of items) {
    const arr = byKind.get(it.kind) ?? [];
    arr.push(it.views);
    byKind.set(it.kind, arr);
  }
  const medians = new Map([...byKind].map(([k, v]) => [k, median(v)]));
  return items
    .filter((it) => (medians.get(it.kind) ?? 0) > 0)
    .map((it) => ({ text: ` ${normalize(it.text).replace(/[^\p{L}\p{N}#@]+/gu, ' ')} `, ratio: it.views / (medians.get(it.kind) as number) }));
}

/** Kelime başında eşleşir: "aurora" → "aurora'nın", "auroranin"; "rora" eşleşmez. */
function mentions(text: string, key: string): boolean {
  return text.includes(` ${key}`) || text.includes(`#${key}`) || text.includes(`@${key}`);
}

/** Fikrin en güvenilir konu sinyali; geçmiş veri yoksa null. */
export function topicSignal(idea: Pick<IdeaForSuggest, 'title'>, corpus: ScoredItem[]): TopicSignal | null {
  const words = candidateWords(idea.title);
  const genericLimit = Math.max(MIN_MATCHES, corpus.length * GENERIC_SHARE);
  let best: TopicSignal | null = null;
  for (const { word, key } of words) {
    const hits = corpus.filter((c) => mentions(c.text, key));
    if (hits.length < MIN_MATCHES || hits.length > genericLimit) continue;
    const ratios = hits.map((h) => h.ratio);
    const signal: TopicSignal = {
      word,
      ratio: median(ratios),
      matches: hits.length,
      hitRate: ratios.filter((r) => r >= HIT_RATIO).length / hits.length,
    };
    if (!best || shrunkRatio(signal) > shrunkRatio(best)) best = signal;
  }
  return best;
}

const fmtRatio = (r: number) => r.toLocaleString('tr-TR', { maximumFractionDigits: 1 });

export function reasonFor(signal: TopicSignal | null): string {
  if (!signal) return 'Bu konuda geçmiş içerik yok: yeni bir deneme.';
  const pct = Math.round(signal.hitRate * 100);
  if (signal.ratio < WEAK_RATIO) {
    return `${signal.word} içerikleri ortalamanın altında kaldı (${fmtRatio(signal.ratio)} kat, ${signal.matches} içerik).`;
  }
  return `${signal.word} içerikleri ortalamanın ${fmtRatio(signal.ratio)} katı izlendi (${signal.matches} içerik, %${pct} tuttu).`;
}

/** Açık fikirleri sıralar: konu gücü × ekip oyu. Sıra eşitse yeni fikir önde. */
export function suggestTopics(ideas: IdeaForSuggest[], corpusItems: CorpusItem[]): TopicSuggestion[] {
  const corpus = scoreCorpus(corpusItems);
  return ideas
    .map((idea): TopicSuggestion => {
      const signal = topicSignal(idea, corpus);
      const base = signal ? shrunkRatio(signal) : 1;
      const votes = Math.max(0, 1 + VOTE_WEIGHT * (idea.up - idea.down));
      return {
        id: idea.id,
        title: idea.title,
        score: base * votes,
        signal,
        reason: reasonFor(signal),
        weak: Boolean(signal && signal.ratio < WEAK_RATIO),
      };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const ca = ideas.find((i) => i.id === a.id)?.created_at ?? '';
      const cb = ideas.find((i) => i.id === b.id)?.created_at ?? '';
      return cb.localeCompare(ca);
    });
}

/**
 * Haftanın listesi: en güçlü, zayıf olmayan fikirler; aynı konudan (aynı
 * eşleşen kelime) yalnız bir tane, ki beş öneriyi tek oyuncu doldurmasın.
 */
export function weeklyPicks(sorted: TopicSuggestion[], count = SUGGEST_COUNT): TopicSuggestion[] {
  const used = new Set<string>();
  const picks: TopicSuggestion[] = [];
  for (const s of sorted) {
    if (picks.length >= count) break;
    if (s.weak) continue;
    const key = s.signal ? normalize(s.signal.word) : `yeni:${s.id}`;
    if (used.has(key)) continue;
    used.add(key);
    picks.push(s);
  }
  return picks;
}
