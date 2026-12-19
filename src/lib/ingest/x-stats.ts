/**
 * Dışarıdan gelen X istatistiklerinin saf katmanı: doğrulama, birleştirme,
 * mantık denetimi.
 *
 * Buradaki tek kural her şeyin üstünde: **eksik alan mevcut değeri ezmez.**
 * Grok `profile_visits`'i bazen boş gönderecek; onu null yazsaydık panelde
 * duran gerçek sayı silinirdi. Kural tek alana özel değil, hepsine geçerli —
 * dışarıdan gelen bir yazıcının "bilmiyorum"u, panelin "biliyorum"unu
 * bozmamalı.
 *
 * Rakamlar doğrulanabilir değil: Grok ne derse o yazılır. Bu yüzden mantık
 * denetimi var. Denetim yazmayı ENGELLEMEZ, uyarı döner — dış kaynağı sessizce
 * reddetmek de sessizce kabul etmek kadar kötü olurdu.
 */

import { z } from 'zod';

/** X haftalık metrik anahtarları — social-weekly.ts'teki tanımla aynı. */
export const X_WEEKLY_KEYS = [
  'followers_total',
  'impressions',
  'engagements',
  'likes',
  'replies',
  'reposts',
  'profile_visits',
] as const;

export type XMetricKey = (typeof X_WEEKLY_KEYS)[number];

/** Veritabanında duran biçim: null yok, ya sayı var ya alan yok. */
export type XMetrics = Partial<Record<XMetricKey, number>>;

/**
 * Dışarıdan gelen biçim: null ve eksik anahtar serbest.
 * İkisi de "bu alana dokunma" demek — saklanan biçimden bu yüzden ayrı.
 */
export type XMetricsInput = Partial<Record<XMetricKey, number | null>>;

/** Sayaçlar negatif olamaz; ondalık da gelmemeli. */
const sayac = z.number().int().nonnegative().nullable().optional();

const metricsSchema = z.object(
  Object.fromEntries(X_WEEKLY_KEYS.map((k) => [k, sayac])) as Record<XMetricKey, typeof sayac>
);

/** Haftalar Pazartesi başlar; başka bir gün gelirse kayıt yanlış haftaya düşer. */
const pazartesi = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'week_start YYYY-MM-DD olmalı')
  .refine((d) => new Date(`${d}T00:00:00Z`).getUTCDay() === 1, 'week_start bir Pazartesi olmalı');

export const weeklySchema = z.object({
  week_start: pazartesi,
  metrics: metricsSchema,
});

export const monthlySchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, 'month YYYY-MM olmalı'),
  metrics: metricsSchema,
});

export type WeeklyPayload = z.infer<typeof weeklySchema>;
export type MonthlyPayload = z.infer<typeof monthlySchema>;

/**
 * Gelen değerleri mevcutların üstüne koyar — ama yalnızca gerçekten gelenleri.
 * null, undefined ve eksik anahtar "dokunma" demektir.
 */
export function mergeMetrics(existing: XMetrics | null | undefined, incoming: XMetricsInput): XMetrics {
  const out: XMetrics = { ...(existing ?? {}) };
  for (const key of X_WEEKLY_KEYS) {
    const value = incoming[key];
    if (value === null || value === undefined) continue;
    out[key] = value;
  }
  return out;
}

/** Hangi alanlar gerçekten yazıldı — yanıtta söylenir ki sessiz kalmasın. */
export function writtenKeys(incoming: XMetricsInput): XMetricKey[] {
  return X_WEEKLY_KEYS.filter((k) => incoming[k] !== null && incoming[k] !== undefined);
}

/** Takipçi sayısında bu orandan fazla düşüş şüphelidir. */
export const FOLLOWER_DROP_LIMIT = 0.1;
/** Bir alanın bir önceki döneme göre bu katından fazla artması şüphelidir. */
export const SPIKE_FACTOR = 10;

/**
 * Yazmayı engellemeyen mantık denetimi.
 *
 * Takipçi geriye gidebilir (insanlar bırakır) ama %10'dan fazla düşüş
 * genelde yanlış hesap ya da yanlış dönem demektir. Ani on kat artış da
 * öyle — gerçek olabilir, ama görülmeden geçmemeli.
 */
export function sanityWarnings(existing: XMetrics | null | undefined, incoming: XMetricsInput): string[] {
  if (!existing) return [];
  const warnings: string[] = [];

  const oncekiTakipci = existing.followers_total;
  const yeniTakipci = incoming.followers_total;
  if (
    typeof oncekiTakipci === 'number' &&
    typeof yeniTakipci === 'number' &&
    oncekiTakipci > 0 &&
    yeniTakipci < oncekiTakipci * (1 - FOLLOWER_DROP_LIMIT)
  ) {
    warnings.push(`Takipçi ${oncekiTakipci} → ${yeniTakipci}: beklenenden fazla düşüş`);
  }

  for (const key of X_WEEKLY_KEYS) {
    const onceki = existing[key];
    const yeni = incoming[key];
    if (typeof onceki !== 'number' || typeof yeni !== 'number') continue;
    if (onceki > 0 && yeni > onceki * SPIKE_FACTOR) {
      warnings.push(`${key} ${onceki} → ${yeni}: ${SPIKE_FACTOR} katından fazla artış`);
    }
  }

  return warnings;
}

// ── Haber ───────────────────────────────────────────────────────────────────

/** Fikir Havuzu'nun kabul ettiği kategoriler. */
export const IDEA_CATEGORIES = ['CONTENT', 'BUSINESS', 'STRATEGY'] as const;

export const haberSchema = z.object({
  title: z.string().trim().min(3, 'Başlık en az 3 karakter').max(300),
  summary: z.string().trim().max(2000).nullable().optional(),
  /** Haberin kaynağı — aynı bağlantı iki kez düşmesin diye tekil. */
  source_url: z.string().trim().url('source_url geçerli bir adres olmalı'),
  /** Hazır metin taslağı; varsa üretim hattı buradan başlar. */
  draft_text: z.string().trim().max(10000).nullable().optional(),
  category: z.enum(IDEA_CATEGORIES).default('CONTENT'),
});

export type HaberPayload = z.infer<typeof haberSchema>;
