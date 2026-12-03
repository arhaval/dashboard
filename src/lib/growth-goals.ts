/**
 * Büyüme hedefleri — ana ekranın "bu ay nereye gidiyoruz" hesabı.
 *
 * Saf katman: veritabanına dokunmaz, tarih ve sayı hesabı burada (testi:
 * scripts/check-growth-goals.ts). Hedefler social_goals tablosunda, gerçekleşen
 * değerler social_monthly_metrics'te (YouTube ve Instagram her ay kendiliğinden
 * dolar).
 *
 * İki tür metrik var:
 *   - Birikimli (takipçi, abone): ay başındaki değer çıkış noktasıdır. 11.708
 *     takipçiyle başlayıp 11.900 hedefleyen için 11.800, yolun %48'idir;
 *     "11.800 / 11.900 = %99" demek yanıltır.
 *   - Akış (izlenme, gösterim): ay sıfırdan başlar.
 */

import { GOAL_METRICS_BY_PLATFORM } from '@/constants';
import type { MetricsPlatform, SocialGoal, SocialMonthlyMetrics } from '@/types';

/** Ay başındaki değerden ölçülen metrikler. Diğerleri her ay sıfırdan başlar. */
export const CUMULATIVE_KEYS: ReadonlySet<string> = new Set(['followers_total', 'subscribers_total', 'subs_total']);

/** Ayın son bu kadar gününde hedef yoksa öneri gelecek ay için yapılır. */
export const PLAN_AHEAD_DAYS = 3;

/** Önerilen hedef, geçen dönemin bu katı kadar büyüme ister. */
export const GROWTH_FACTOR = 1.2;
/** Akış metriklerinde son iki ayın ortalamasının bu katı hedeflenir. */
export const FLOW_FACTOR = 1.1;

/** Beklenen tempodan bu kadar geride olmak hâlâ "yolunda" sayılır. */
const PACE_TOLERANCE = 0.05;

/** Öneri yapılacak metrikler — her platformun kitlesi ve ana erişimi. */
const SUGGEST_KEYS: Partial<Record<MetricsPlatform, string[]>> = {
  YOUTUBE: ['subscribers_total', 'video_views', 'shorts_views'],
  INSTAGRAM: ['followers_total', 'views'],
  TWITCH: ['followers_total', 'avg_viewers'],
  X: ['followers_total', 'impressions'],
  KICK: ['followers_total'],
  TIKTOK: ['followers_total', 'views'],
};

export type GoalState = 'done' | 'onTrack' | 'behind' | 'noData';

export interface GrowthGoalRow {
  platform: MetricsPlatform;
  metricKey: string;
  label: string;
  /** Çıkış noktası: birikimlide geçen ayın değeri, akışta 0. */
  baseline: number;
  actual: number;
  target: number;
  /** 0..1 (üstü olabilir) — yolun ne kadarı alındı. */
  progress: number;
  /** 0..1 — ayın bugüne kadarki kısmı; tempo çizgisi. */
  expected: number;
  state: GoalState;
  /** Hedefe kalan; bittiyse 0. */
  remaining: number;
  /** Kalan günlere bölünmüş ihtiyaç; bittiyse null. */
  perDay: number | null;
}

export interface GoalSuggestion {
  platform: MetricsPlatform;
  metricKey: string;
  label: string;
  /** Önerinin dayandığı son değer. */
  current: number;
  target: number;
}

// -- tarih -------------------------------------------------------------------

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function daysInMonth(month: string): number {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Bugün (YYYY-MM-DD) dahil ayın bitimine kalan gün. */
export function daysLeftInMonth(today: string): number {
  return daysInMonth(today.slice(0, 7)) - Number(today.slice(8, 10)) + 1;
}

/**
 * Hedef konuşulacak ay. Ayın son günlerinde bu ayın hedefi kalmamışsa
 * öneri gelecek aya yapılır — 29 Kasım'da Kasım hedefi koymanın anlamı yok.
 */
export function planningMonth(today: string, hasCurrentGoals: boolean): { month: string; ahead: boolean } {
  const current = today.slice(0, 7);
  if (hasCurrentGoals || daysLeftInMonth(today) > PLAN_AHEAD_DAYS) return { month: current, ahead: false };
  return { month: shiftMonth(current, 1), ahead: true };
}

// -- sayı --------------------------------------------------------------------

export function metricValue(row: SocialMonthlyMetrics | undefined, key: string): number | null {
  if (!row) return null;
  const v = Number((row as unknown as Record<string, unknown>)[key]);
  return Number.isFinite(v) && v > 0 ? v : null;
}

/** Yukarı, iki anlamlı basamağa: 122 → 130, 2.252.207 → 2.300.000. */
export function ceilNice(n: number): number {
  if (n <= 0) return 0;
  const step = 10 ** Math.max(Math.floor(Math.log10(n)) - 1, 0);
  return Math.ceil(n / step) * step;
}

export function metricLabel(platform: MetricsPlatform, key: string): string {
  return GOAL_METRICS_BY_PLATFORM[platform]?.find((m) => m.key === key)?.label ?? key;
}

// -- hedefin durumu ----------------------------------------------------------

export function evaluateGoals(input: {
  today: string;
  month: string;
  goals: Pick<SocialGoal, 'platform' | 'metric_key' | 'target_value'>[];
  metrics: SocialMonthlyMetrics[];
  previousMetrics: SocialMonthlyMetrics[];
}): GrowthGoalRow[] {
  const total = daysInMonth(input.month);
  const current = input.today.slice(0, 7);
  // Gelecek ayın hedefi henüz başlamadı; geçmiş ay tamamlandı.
  const elapsed = input.month > current ? 0 : input.month < current ? total : Number(input.today.slice(8, 10));
  const daysLeft = Math.max(total - elapsed + (input.month === current ? 1 : 0), 0);
  const expected = elapsed / total;

  return input.goals.map((g) => {
    const cumulative = CUMULATIVE_KEYS.has(g.metric_key);
    const row = input.metrics.find((m) => m.platform === g.platform);
    const prev = input.previousMetrics.find((m) => m.platform === g.platform);
    const measured = metricValue(row, g.metric_key);
    const baseline = cumulative ? metricValue(prev, g.metric_key) ?? 0 : 0;
    const actual = measured ?? (cumulative ? baseline : 0);
    const target = g.target_value;
    const span = target - baseline;
    const progress = span > 0 ? Math.max(actual - baseline, 0) / span : actual >= target ? 1 : 0;
    const remaining = Math.max(target - actual, 0);

    let state: GoalState;
    if (remaining === 0) state = 'done';
    else if (measured === null) state = 'noData';
    else state = progress + PACE_TOLERANCE >= expected ? 'onTrack' : 'behind';

    return {
      platform: g.platform,
      metricKey: g.metric_key,
      label: metricLabel(g.platform, g.metric_key),
      baseline,
      actual,
      target,
      progress,
      expected,
      state,
      remaining,
      perDay: remaining > 0 && daysLeft > 0 ? Math.ceil(remaining / daysLeft) : null,
    };
  });
}

// -- öneri -------------------------------------------------------------------

/**
 * Hedefi olmayan ay için öneri. `reference` hedef ayından önceki ay, `before`
 * ondan önceki. Birikimlide geçen ayki artışın GROWTH_FACTOR katı istenir;
 * akışta son iki ayın ortalamasının FLOW_FACTOR katı. Verisi güncellenmeyen
 * platform önerilmez (hedefi ölçülemez).
 */
export function suggestGoals(input: {
  reference: SocialMonthlyMetrics[];
  before: SocialMonthlyMetrics[];
}): GoalSuggestion[] {
  const out: GoalSuggestion[] = [];
  for (const [platform, keys] of Object.entries(SUGGEST_KEYS) as [MetricsPlatform, string[]][]) {
    const ref = input.reference.find((m) => m.platform === platform);
    const prev = input.before.find((m) => m.platform === platform);
    for (const key of keys) {
      const current = metricValue(ref, key);
      if (current === null) continue;
      const earlier = metricValue(prev, key);
      let target: number;
      if (CUMULATIVE_KEYS.has(key)) {
        const gain = earlier !== null ? current - earlier : 0;
        // Geçen ay büyüme yoksa (ya da bilinmiyorsa) küçük ama gerçek bir adım: %1.
        const ask = gain > 0 ? gain * GROWTH_FACTOR : current * 0.01;
        target = current + ceilNice(ask);
      } else {
        const avg = earlier !== null ? (current + earlier) / 2 : current;
        target = ceilNice(Math.max(avg, current) * FLOW_FACTOR);
      }
      out.push({ platform, metricKey: key, label: metricLabel(platform, key), current, target });
    }
  }
  return out;
}
