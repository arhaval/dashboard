/**
 * "Tutar mı?": yayından önce, yalnız metne bakarak Reels tahmini. Saf katman;
 * modeli `content-forecast.service.ts` kurar, kart istemcide canlı hesaplar.
 * Testi `scripts/check-content-forecast.ts`.
 *
 * Kesin tahmin değildir: görüntüyü, kurguyu ve paylaşım saatini görmez. Bu
 * yüzden puan her zaman gerekçesiyle gösterilir ve isabeti `forecastAccuracy`
 * ile sürekli ölçülür. Puan kuralları geçmiş Reels'lerden çıktı (2026-12-19,
 * eski %60'tan kural, yeni %40'ta deneme: "Güçlü" 13'te 11 tuttu).
 */

import { CONTENT_TOPICS } from '@/constants/content-topics';
import { isAdScript, SCRIPT_MIN_RATIO } from '@/lib/content-insights';
import { MIN_AGE_DAYS, WINDOW_DAYS, FAILS_RATIO, WORKS_RATIO, median, mentionsTopic } from '@/lib/what-works';

const DAY_MS = 86_400_000;

/** Bir konunun katı için gereken en az Reels. */
export const FORECAST_MIN_TOPIC = 5;
/** Modelin kurulması için gereken en az Reels. */
export const FORECAST_MIN_SAMPLE = 30;
/** Bundan kısa metin değerlendirilmez. */
export const FORECAST_MIN_WORDS = 20;

/** Giriş cümlesinin iyi aralığı (kelime). Tutanların girişi 12–16 kelime çıktı. */
export const OPENING_GOOD = { min: 10, max: 18 } as const;
const OPENING_TOO_SHORT = 6;
/** Metin uzunluğunun iyi aralığı (kelime). Tutan Reels 160–200 kelime. */
export const LENGTH_GOOD = { min: 150, max: 230 } as const;
const LENGTH_TOO_SHORT = 100;
/** Tutan metinlerde ortanca 5 somut sayı geçiyor. */
export const NUMBERS_GOOD = 5;

/** Puan → seviye. */
const STRONG_AT = 3;
const MEDIUM_AT = 1;

/** Merak açan giriş: soru, "hiç duydunuz mu", "ya … olsaydı", "neden/nasıl". */
const CURIOUS = /\?|\bhiç\b|hatırl|biliyor mu|duydunuz|\bya\b|nasıl|neden|\bkim\b|olabilir mi|ne olurdu/i;
/** Düz haber girişi: tarih, saat, skor, duyuru. En çok kaydırılan girişler böyle. */
const PLAIN_NEWS = /(yarın|bugün|saat|karşılaşma|maçında|kazandı|kaybetti|başlıyor|açıkladı|resmen|transfer)/i;

export type ForecastLevel = 'strong' | 'medium' | 'risky';
export const FORECAST_LABELS: Record<ForecastLevel, string> = { strong: 'Güçlü', medium: 'Orta', risky: 'Riskli' };

export interface ForecastReason {
  tone: 'good' | 'bad' | 'tip';
  text: string;
}

export interface Forecast {
  level: ForecastLevel;
  score: number;
  reasons: ForecastReason[];
}

/** Konu → kat (kanalın son bir yılındaki Reels'lerinden). */
export interface ForecastModel {
  sample: number;
  topics: { key: string; label: string; ratio: number }[];
}

export interface ForecastRow {
  /** Başlık ya da açıklama (konu aranır). */
  title: string;
  /** Seslendirme metni. */
  text: string;
  views: number;
  publishedAt: string;
}

const wordsOf = (t: string) => t.split(/\s+/).filter(Boolean);
const numbersIn = (t: string) => (t.match(/(?<![\p{L}\d])\d+(?:[.,]\d+)*/gu) ?? []).length;

export function firstSentence(text: string): string {
  return text.trim().split(/(?<=[.!?…])\s+/)[0] ?? '';
}

/** Tahmine giren satırlar: olgun, son bir yıl, reklam değil, gösterim dışı kalmamış. */
function usable(rows: ForecastRow[], now: number): ForecastRow[] {
  const fresh = rows.filter((r) => {
    const age = (now - Date.parse(r.publishedAt)) / DAY_MS;
    return r.views > 0 && age >= MIN_AGE_DAYS && age <= WINDOW_DAYS
      && wordsOf(r.text).length >= FORECAST_MIN_WORDS && !isAdScript(r.text);
  });
  const mid = median(fresh.map((r) => r.views));
  return fresh.filter((r) => r.views >= mid * SCRIPT_MIN_RATIO);
}

/** Model: her konunun katı. Yeterli veri yoksa null. */
export function buildForecastModel(rows: ForecastRow[], now: number = Date.now()): ForecastModel | null {
  const ok = usable(rows, now);
  if (ok.length < FORECAST_MIN_SAMPLE) return null;
  const mid = median(ok.map((r) => r.views));
  const topics = CONTENT_TOPICS.flatMap((t) => {
    const g = ok.filter((r) => mentionsTopic(`${r.title} ${r.text}`, t));
    return g.length >= FORECAST_MIN_TOPIC
      ? [{ key: t.key, label: t.label, ratio: Math.round(median(g.map((r) => r.views / mid)) * 100) / 100 }]
      : [];
  });
  return { sample: ok.length, topics };
}

const kat = (r: number) => `${r.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}×`;

/** Metnin tahmini. Metin çok kısaysa null. */
export function forecast(title: string, text: string, model: ForecastModel): Forecast | null {
  const words = wordsOf(text).length;
  if (words < FORECAST_MIN_WORDS) return null;
  const reasons: ForecastReason[] = [];
  let score = 0;

  const hits = model.topics.filter((t) => mentionsTopic(`${title} ${text}`, CONTENT_TOPICS.find((c) => c.key === t.key)!));
  const best = hits.reduce<(typeof hits)[number] | null>((a, t) => (!a || t.ratio > a.ratio ? t : a), null);
  const worst = hits.reduce<(typeof hits)[number] | null>((a, t) => (!a || t.ratio < a.ratio ? t : a), null);
  if (best && best.ratio >= WORKS_RATIO) { score += 2; reasons.push({ tone: 'good', text: `Konu tutuyor: ${best.label} ${kat(best.ratio)}` }); }
  if (worst && worst.ratio <= FAILS_RATIO) { score -= 2; reasons.push({ tone: 'bad', text: `Konu tutmuyor: ${worst.label} ${kat(worst.ratio)}` }); }

  const opening = firstSentence(text);
  const openingWords = wordsOf(opening).length;
  const curious = CURIOUS.test(opening);
  if (curious) { score += 1; reasons.push({ tone: 'good', text: 'Giriş merak açıyor' }); }
  else if (PLAIN_NEWS.test(opening)) { score -= 2; reasons.push({ tone: 'bad', text: 'Giriş düz haber cümlesi: en çok kaydırılan girişler böyle' }); }
  else reasons.push({ tone: 'tip', text: 'Giriş merak açmıyor: soru, "hiç duydunuz mu?" ya da şaşırtıcı bir sayı dene' });

  if (openingWords >= OPENING_GOOD.min && openingWords <= OPENING_GOOD.max) { score += 1; reasons.push({ tone: 'good', text: `Giriş uzunluğu iyi (${openingWords} kelime)` }); }
  else if (openingWords < OPENING_TOO_SHORT) { score -= 1; reasons.push({ tone: 'bad', text: `Giriş çok kısa (${openingWords} kelime); tutanlar 12–16` }); }

  if (words >= LENGTH_GOOD.min && words <= LENGTH_GOOD.max) { score += 1; reasons.push({ tone: 'good', text: `Uzunluk iyi (${words} kelime)` }); }
  else if (words < LENGTH_TOO_SHORT) { score -= 1; reasons.push({ tone: 'bad', text: `Metin kısa (${words} kelime); tutanlar 160–200` }); }
  else if (words > LENGTH_GOOD.max) reasons.push({ tone: 'tip', text: `Metin uzun (${words} kelime); Reels'te 160–200 en iyisi` });

  const nums = numbersIn(text);
  if (nums >= NUMBERS_GOOD) { score += 1; reasons.push({ tone: 'good', text: `Somut sayı var (${nums})` }); }
  else reasons.push({ tone: 'tip', text: `Az sayı (${nums}); tutan metinlerde 5 ve üstü` });

  const level: ForecastLevel = score >= STRONG_AT ? 'strong' : score >= MEDIUM_AT ? 'medium' : 'risky';
  return { level, score, reasons };
}

export interface AccuracyRow {
  level: ForecastLevel;
  count: number;
  /** Gerçekte tutan (≥ 1,2 kat) ve tutmayan (≤ 0,8 kat) yüzdesi. */
  worked: number;
  failed: number;
}

export interface ForecastAccuracy {
  /** Kaç Reels'te sınandı. */
  tested: number;
  /** Tahmin olmasaydı tutma oranı (%). */
  baseWorked: number;
  rows: AccuracyRow[];
}

/**
 * İsabet: her Reels, yalnız ondan ÖNCE izlenmesi oturmuş Reels'lerle kurulan
 * modelle tahmin edilir ve gerçek katıyla karşılaştırılır. Gelecek bilgisi
 * sızmaz; yeni Reels geldikçe sayı kendiliğinden güncellenir.
 */
export function forecastAccuracy(rows: ForecastRow[], now: number = Date.now()): ForecastAccuracy | null {
  const ok = usable(rows, now).sort((a, b) => Date.parse(a.publishedAt) - Date.parse(b.publishedAt));
  const mid = median(ok.map((r) => r.views));
  const results: { level: ForecastLevel; ratio: number }[] = [];
  for (const r of ok) {
    const at = Date.parse(r.publishedAt);
    const model = buildForecastModel(rows.filter((p) => Date.parse(p.publishedAt) < at), at);
    const f = model && forecast(r.title, r.text, model);
    if (f) results.push({ level: f.level, ratio: r.views / mid });
  }
  if (results.length === 0) return null;
  const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);
  return {
    tested: results.length,
    baseWorked: pct(results.filter((x) => x.ratio >= WORKS_RATIO).length, results.length),
    rows: (['strong', 'medium', 'risky'] as ForecastLevel[]).map((level) => {
      const g = results.filter((x) => x.level === level);
      return {
        level,
        count: g.length,
        worked: pct(g.filter((x) => x.ratio >= WORKS_RATIO).length, g.length),
        failed: pct(g.filter((x) => x.ratio <= FAILS_RATIO).length, g.length),
      };
    }),
  };
}
