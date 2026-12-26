/**
 * X Masası'nın öğrenen kısmı: "bekleyen haberlerden önce hangisi?" Saf katman;
 * testi `scripts/check-x-forecast.ts`.
 *
 * Kendi tweet'lerimizden öğrenir: her kelimenin (oyuncu, takım, konu) ve her
 * yazım özelliğinin (soru, aktarılan söz, skor…) geçtiği tweet'ler ortalamadan
 * ne kadar iyi gitmiş. Metnin puanı taşıdığı parçaların toplamıdır; az görülen
 * parça az etkiler. Tablo yok: her gece yeni sayılar gelince yeniden öğrenir.
 *
 * Seviye haberlerin KENDİ arasındadır (üst, orta, alt üçte bir). Mutlak sınır
 * konmadı: Grok'un metinleri sıradan maç duyurularından çarpıcı olduğu için
 * 105 haberin 92'si "güçlü" çıkıyor, hiçbir şey ayırmıyordu (2026-12-25).
 * Aynı gün geçmişte sınandı (üst / alt üçte birde tutan): Ağustos–Eylül %48/%36,
 * Ekim %96/%67, Kasım–Aralık %78/%22. Veri biriktikçe iyileşiyor; bu yüzden
 * öğrenme penceresi bir yıldır ve `accuracy` son tweet'lerden hesaplanır.
 */

import { matchWords } from '@/lib/news-match';
import { FAILS_RATIO, WORKS_RATIO, median } from '@/lib/what-works';
import { SETTLE_HOURS, type TweetRow } from '@/lib/x-desk';

const HOUR_MS = 3_600_000;
/** Tweet'in katı, kendisinden önceki bu kadar gönderinin ortancasına göredir. */
const LEVEL_WINDOW = 60;
const LEVEL_MIN = 30;
/** Bundan az örnekle öğrenilmez, sınama da sayılmaz. */
export const LEARN_MIN = 100;
/** Öğrenmek için geriye bakılan süre. */
export const LEARN_DAYS = 365;
/** İsabet son bu kadar haber türü tweet'ten: modelin bugünkü hâlini gösterir. */
const ACCURACY_LAST = 100;
/** Sınamada model bu kadar tweet'te bir yeniden kurulur. */
const REFIT_EVERY = 15;
/** Az görülen parçayı sıfıra çeker (ridge cezası). */
const SHRINK = 60;
/** Parçaların payı birbirine göre düzeltilir; bu kadar turda oturur. */
const FIT_ROUNDS = 12;
const MIN_SEEN = 3;
/** Gerekçede gösterilecek parça için en az örnek. */
const REASON_MIN_SEEN = 5;
const REASON_MAX = 4;
/** Sayının logaritması sonsuza gitmesin. */
const MIN_RATIO = 0.02;

/** Çekiliş ve reklam haber değildir, öğrenmeyi bozar. */
const NOT_NEWS = /çekiliş|hediye|takipçimize|indirim|sponsor|#reklam|iş ?birliği|kazananlar/i;
export const isPromo = (text: string) => NOT_NEWS.test(text);

export interface Trait {
  key: string;
  label: string;
  test: (text: string, words: number) => boolean;
}

export const TRAITS: readonly Trait[] = [
  { key: 'soru', label: 'Soru soran', test: (t) => t.includes('?') },
  { key: 'soz', label: 'Birinin sözünü aktaran', test: (t) => /["“”]/.test(t) },
  { key: 'iddia', label: 'İddia ya da söylenti', test: (t) => /iddia|söylenti|ilgileniyor|görüş|olabilir/i.test(t) },
  { key: 'siren', label: '🚨 ile başlayan', test: (t) => t.includes('🚨') },
  { key: 'turk', label: 'Temsilcimiz / 🇹🇷 geçen', test: (t) => t.includes('🇹🇷') || /temsilcimiz/i.test(t) },
  { key: 'sayi', label: 'Çok sayı içeren', test: (t) => (t.match(/\d+/g) ?? []).length >= 3 },
  { key: 'skor', label: 'Skor veren', test: (t) => /\b\d{1,2}\s*-\s*\d{1,2}\b/.test(t) },
  { key: 'mac', label: 'Maç duyurusu ya da sonucu', test: (t) => /karşılaş|mücadele|saat \d|bugün|bu akşam|kazan|kaybet|mağlup|yendi|turladı/i.test(t) },
  { key: 'kisa', label: 'Kısa (12 kelimeden az)', test: (_, n) => n < 12 },
  { key: 'uzun', label: 'Uzun (35 kelimeden çok)', test: (_, n) => n > 35 },
];

const TRAIT_PREFIX = '#';

function partsOf(text: string): string[] {
  const words = matchWords(text);
  return [...new Set(words), ...TRAITS.filter((t) => t.test(text, words.length)).map((t) => TRAIT_PREFIX + t.key)];
}

export interface RatedPost {
  text: string;
  parts: string[];
  at: number;
  /** O dönemdeki ortanca gönderinin kaç katı. */
  ratio: number;
}

/** Yanıt, reklam ve sayısı oturmamış tweet girmez. Kat, o günkü seviyeye göredir. */
export function ratePosts(rows: TweetRow[], now: number = Date.now()): RatedPost[] {
  const posts = rows
    .filter((t) => t.post_type !== 'reply' && t.impressions != null && !isPromo(t.text))
    .map((t) => ({ text: t.text, at: Date.parse(t.posted_at), views: t.impressions as number }))
    .filter((t) => t.at <= now - SETTLE_HOURS * HOUR_MS)
    .sort((a, b) => a.at - b.at);
  // Gönderiler zamana göre sıralı, "sonucu belli olanlar" sınırı da ileri
  // gidiyor: her gönderi için baştan taramak yerine sınır tek yönde kayar.
  // (Eskiden her gönderide bütün geçmiş yeniden süzülüyordu.)
  const out: RatedPost[] = [];
  let sinir = 0;
  for (const t of posts) {
    const once = t.at - SETTLE_HOURS * HOUR_MS;
    while (sinir < posts.length && posts[sinir].at < once) sinir += 1;
    const before = posts.slice(Math.max(0, sinir - LEVEL_WINDOW), sinir);
    const level = before.length >= LEVEL_MIN ? median(before.map((p) => p.views)) : 0;
    if (level > 0) out.push({ text: t.text, parts: partsOf(t.text), at: t.at, ratio: t.views / level });
  }
  return out;
}

interface PartEffect {
  effect: number;
  count: number;
  /** Bu parçanın geçtiği tweet'lerin ortanca katı. */
  ratio: number;
}
type Effects = Map<string, PartEffect>;

function learnEffects(posts: RatedPost[]): Effects {
  const gain = posts.map((p) => Math.log(Math.max(p.ratio, MIN_RATIO)));
  const mean = gain.reduce((a, b) => a + b, 0) / Math.max(gain.length, 1);
  const seen = new Map<string, number[]>();
  posts.forEach((p, i) => {
    for (const k of p.parts) {
      const at = seen.get(k);
      if (at) at.push(i);
      else seen.set(k, [i]);
    }
  });
  const used = [...seen].filter(([, at]) => at.length >= MIN_SEEN);

  // Birlikte geçen parçalar (ör. "HLTV" ile "Top 20") aynı başarıyı iki kez
  // almasın: her turda parça yalnız kalanı açıklar.
  const rest = gain.map((g) => g - mean);
  const effect = new Map<string, number>();
  for (let round = 0; round < FIT_ROUNDS; round += 1) {
    for (const [k, at] of used) {
      const old = effect.get(k) ?? 0;
      const next = (at.reduce((a, i) => a + rest[i], 0) + at.length * old) / (at.length + SHRINK);
      for (const i of at) rest[i] -= next - old;
      effect.set(k, next);
    }
  }
  return new Map(used.map(([k, at]) => [k, { effect: effect.get(k) ?? 0, count: at.length, ratio: median(at.map((i) => posts[i].ratio)) }]));
}

function scoreOf(parts: string[], effects: Effects): number {
  return parts.reduce((a, k) => a + (effects.get(k)?.effect ?? 0), 0);
}

export type XForecastLevel = 'strong' | 'medium' | 'weak';

export interface XAccuracy {
  level: XForecastLevel;
  count: number;
  /** Gerçekte tutan ve tutmayan yüzdesi. */
  worked: number;
  failed: number;
}

export interface XModel {
  effects: Effects;
  /** Öğrenilen tweet sayısı. */
  sample: number;
  /** Haber türü tweet'lerdeki isabet; örnek azsa boş. */
  accuracy: XAccuracy[];
}

/** Sıralı puanların üst ve alt üçte bir sınırı. */
export interface Cutoffs { strongAt: number; weakAt: number }

export function cutoffsOf(scores: number[]): Cutoffs {
  const sorted = [...scores].sort((a, b) => b - a);
  const third = Math.floor(sorted.length / 3);
  if (third === 0) return { strongAt: Infinity, weakAt: -Infinity };
  return { strongAt: sorted[third - 1], weakAt: sorted[sorted.length - third] };
}

/** Maç duyurusu ve skor haber masasından çıkmaz; isabet onlarsız ölçülür. */
const MATCH_DAY = ['mac', 'skor'].map((k) => TRAIT_PREFIX + k);

/**
 * Öğrenir ve kendini sınar: her tweet yalnız ondan ÖNCE sonucu belli olan
 * tweet'lerle puanlanır. Öğrendiği tweet'i yeniden puanlamak olduğundan iyi
 * gösterirdi.
 */
export function learn(posts: RatedPost[]): XModel | null {
  if (posts.length < LEARN_MIN) return null;
  // Sınama yalnız SON tweet'leri gösteriyor (`accuracy` son 100'ü alır), ama
  // model baştan beri her 15 tweet'te yeniden kuruluyordu: 640 gönderide 43
  // kurulum, X Masası'nın açılışında 390 ms. Sondan başlanır, yeter sayıya
  // ulaşınca durulur; gösterilen sonuç aynı.
  const tested: { score: number; ratio: number }[] = [];
  const bloklar: number[] = [];
  for (let i = 0; i < posts.length; i += REFIT_EVERY) bloklar.push(i);
  for (const i of bloklar.reverse()) {
    const known = posts.filter((p) => p.at < posts[i].at - SETTLE_HOURS * HOUR_MS);
    // Daha erken blokta geçmiş daha da az; aramaya devam etmenin anlamı yok.
    if (known.length < LEARN_MIN) break;
    const effects = learnEffects(known);
    const blok: { score: number; ratio: number }[] = [];
    for (const p of posts.slice(i, i + REFIT_EVERY)) {
      if (!MATCH_DAY.some((k) => p.parts.includes(k))) blok.push({ score: scoreOf(p.parts, effects), ratio: p.ratio });
    }
    tested.unshift(...blok);
    if (tested.length >= ACCURACY_LAST) break;
  }
  return { effects: learnEffects(posts), sample: posts.length, accuracy: tested.length >= ACCURACY_LAST ? accuracyOf(tested.slice(-ACCURACY_LAST)) : [] };
}

function accuracyOf(tested: { score: number; ratio: number }[]): XAccuracy[] {
  const cut = cutoffsOf(tested.map((t) => t.score));
  return (['strong', 'medium', 'weak'] as const).map((level) => {
    const g = tested.filter((t) => levelOf(t.score, cut) === level);
    const pct = (n: number) => (g.length ? Math.round((n / g.length) * 100) : 0);
    return {
      level, count: g.length,
      worked: pct(g.filter((t) => t.ratio >= WORKS_RATIO).length),
      failed: pct(g.filter((t) => t.ratio <= FAILS_RATIO).length),
    };
  });
}

export function levelOf(score: number, cut: Cutoffs): XForecastLevel {
  if (score >= cut.strongAt) return 'strong';
  return score <= cut.weakAt ? 'weak' : 'medium';
}

export interface XReason {
  label: string;
  ratio: number;
  count: number;
}

export interface XForecast {
  score: number;
  /** Puanı en çok oynatan, adı konabilen parçalar. */
  reasons: XReason[];
}

/** Oyuncu, takım, turnuva gibi özel ad: büyük harfle ya da rakamla yazılmış. */
function namesIn(text: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const raw of text.replace(/https?:\/\/\S+/g, ' ').split(/\s+/)) {
    const [word] = matchWords(raw);
    const clean = raw.replace(/[’'`´].*$/u, '').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
    // Cümle başındaki sıradan kelime de büyük harflidir: ikinci büyük harf ya da rakam aranır.
    if (word && /^\p{L}/u.test(clean) && (/\d/.test(clean) || /\p{Lu}.*\p{Lu}/u.test(clean))) out.set(word, clean);
  }
  return out;
}

export function forecastTweet(text: string, model: XModel): XForecast {
  const parts = partsOf(text);
  const names = namesIn(text);
  const reasons = parts
    .flatMap((k) => {
      const e = model.effects.get(k);
      const label = k.startsWith(TRAIT_PREFIX) ? TRAITS.find((t) => TRAIT_PREFIX + t.key === k)?.label : names.get(k);
      // Ortalamada giden parça gerekçe değildir.
      if (!e || !label || e.count < REASON_MIN_SEEN || (e.ratio < WORKS_RATIO && e.ratio > FAILS_RATIO)) return [];
      return [{ label, ratio: e.ratio, count: e.count, weight: Math.abs(e.effect) }];
    })
    .sort((a, b) => b.weight - a.weight)
    .slice(0, REASON_MAX)
    .map(({ label, ratio, count }) => ({ label, ratio, count }));
  return { score: scoreOf(parts, model.effects), reasons };
}

export interface XLesson extends XReason { works: boolean }

/** Bir dersin yazılması için en az örnek. */
const LESSON_MIN_SEEN = 10;

/** Yazım özelliklerinden çıkan dersler, en iyi gidenden. */
export function lessons(model: XModel): XLesson[] {
  return TRAITS.flatMap((t) => {
    const e = model.effects.get(TRAIT_PREFIX + t.key);
    if (!e || e.count < LESSON_MIN_SEEN || (e.ratio < WORKS_RATIO && e.ratio > FAILS_RATIO)) return [];
    return [{ label: t.label, ratio: e.ratio, count: e.count, works: e.ratio >= WORKS_RATIO }];
  }).sort((a, b) => b.ratio - a.ratio);
}

/** "Önce bunlar": haber bu kadar saat taze sayılır. */
export const PICK_MAX_HOURS = 36;
export const PICK_COUNT = 3;

interface Pickable {
  createdAt: string;
  advice: string | null;
  forecast: { level: XForecastLevel; score: number } | null;
  tweets: unknown[];
}

/** Şimdi atılacaklar: taze, atılmamış, Grok'un "bekle" demediği, öne çıkan haberler. */
export function firstPicks<T extends Pickable>(news: T[], now: number): T[] {
  return news
    .filter((n) => n.forecast?.level === 'strong' && n.advice !== 'BEKLE' && n.tweets.length === 0
      && now - Date.parse(n.createdAt) <= PICK_MAX_HOURS * HOUR_MS)
    .sort((a, b) => (b.forecast?.score ?? 0) - (a.forecast?.score ?? 0))
    .slice(0, PICK_COUNT);
}
