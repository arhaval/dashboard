/**
 * Haftalık sosyal medya metrikleri — tanımlar ve saf hesap.
 *
 * Hafta Pazartesi 00:00 – Pazar 23:59 (Türkiye). Her platformun metrikleri ve
 * her metriğin KAYNAĞI burada tek yerde:
 *   api       — sunucu her gün yazar (channel/social-sync cron'u)
 *   tarayici  — haftada bir Claude, oturumu açık Chrome'dan okur
 *               (.claude/skills/haftalik-sosyal)
 * Testi: scripts/check-social-weekly.ts.
 */

import { z } from 'zod';
import { addDaysISO, todayTR, weekStartOf } from '@/lib/utils/dates';

export const WEEKLY_PLATFORMS = ['YOUTUBE', 'INSTAGRAM', 'TWITCH', 'KICK', 'TIKTOK', 'X'] as const;
export type WeeklyPlatform = (typeof WEEKLY_PLATFORMS)[number];
export type WeeklySource = 'api' | 'tarayici';

export interface WeeklyMetricDef {
  key: string;
  label: string;
  source: WeeklySource;
  /** Tamamlanma hesabına girmeyen, "varsa iyi olur" alan. */
  optional?: boolean;
}

/** Platform başına haftalık metrikler. Sıra ekrandaki sıradır. */
export const WEEKLY_METRICS: Record<WeeklyPlatform, WeeklyMetricDef[]> = {
  YOUTUBE: [
    { key: 'followers_total', label: 'Abone', source: 'api' },
    { key: 'video_views', label: 'Video izlenme', source: 'api' },
    { key: 'shorts_views', label: 'Shorts izlenme', source: 'api' },
    { key: 'live_views', label: 'Canlı izlenme', source: 'api' },
    { key: 'likes', label: 'Beğeni', source: 'api' },
    { key: 'comments', label: 'Yorum', source: 'api' },
  ],
  INSTAGRAM: [
    { key: 'followers_total', label: 'Takipçi', source: 'api' },
    { key: 'views', label: 'Görüntülenme', source: 'api' },
    { key: 'likes', label: 'Beğeni', source: 'api' },
    { key: 'comments', label: 'Yorum', source: 'api' },
    { key: 'saves', label: 'Kaydetme', source: 'api' },
    { key: 'shares', label: 'Paylaşım', source: 'api' },
  ],
  TWITCH: [
    { key: 'followers_total', label: 'Takipçi', source: 'api' },
    { key: 'stream_minutes', label: 'Yayın süresi (dk)', source: 'tarayici' },
    { key: 'stream_count', label: 'Yayın sayısı', source: 'tarayici' },
    { key: 'avg_viewers', label: 'Ort. izleyici', source: 'tarayici' },
    { key: 'peak_viewers', label: 'Zirve izleyici', source: 'tarayici' },
    { key: 'live_views', label: 'Canlı izlenme', source: 'tarayici' },
    { key: 'unique_viewers', label: 'Tekil izleyici', source: 'tarayici', optional: true },
    { key: 'unique_chatters', label: 'Tekil sohbet', source: 'tarayici', optional: true },
  ],
  KICK: [
    { key: 'followers_total', label: 'Takipçi', source: 'api' },
    { key: 'stream_minutes', label: 'Yayın süresi (dk)', source: 'tarayici' },
    { key: 'stream_count', label: 'Yayın sayısı', source: 'tarayici' },
    { key: 'avg_viewers', label: 'Ort. izleyici', source: 'tarayici' },
    { key: 'peak_viewers', label: 'Zirve izleyici', source: 'tarayici' },
    { key: 'live_views', label: 'Canlı izlenme', source: 'tarayici', optional: true },
  ],
  TIKTOK: [
    { key: 'followers_total', label: 'Takipçi', source: 'tarayici' },
    { key: 'views', label: 'Video izlenme', source: 'tarayici' },
    { key: 'likes', label: 'Beğeni', source: 'tarayici' },
    { key: 'comments', label: 'Yorum', source: 'tarayici' },
    { key: 'shares', label: 'Paylaşım', source: 'tarayici' },
    { key: 'profile_views', label: 'Profil görüntülenme', source: 'tarayici', optional: true },
  ],
  X: [
    { key: 'followers_total', label: 'Takipçi', source: 'tarayici' },
    { key: 'impressions', label: 'Gösterim', source: 'tarayici' },
    { key: 'engagements', label: 'Etkileşim', source: 'tarayici' },
    { key: 'likes', label: 'Beğeni', source: 'tarayici' },
    { key: 'replies', label: 'Yanıt', source: 'tarayici' },
    { key: 'reposts', label: 'Yeniden paylaşım', source: 'tarayici' },
    { key: 'profile_visits', label: 'Profil ziyareti', source: 'tarayici' },
  ],
};

export type WeeklyValues = Record<string, number>;

/**
 * Şimdilik yayın yapılmayan platformlar: tarayıcıdan okunan alanları eksik
 * sayılmaz, sabah bildirimi onlar için çalmaz. API'nin yazdığı takipçi sürer.
 * Platforma dönülünce buradan silinir. (Twitch: 2026-12-18 kullanıcı kararı)
 */
export const PAUSED_PLATFORMS: ReadonlySet<WeeklyPlatform> = new Set<WeeklyPlatform>(['TWITCH']);

// -- hafta -------------------------------------------------------------------

export interface WeekRange {
  /** Pazartesi, YYYY-MM-DD */
  start: string;
  /** Pazar, YYYY-MM-DD */
  end: string;
}

export function weekOf(start: string): WeekRange {
  return { start, end: addDaysISO(start, 6) };
}

/** Bugünden önce TAMAMLANMIŞ son hafta (Türkiye). Pazartesi çalışınca dünkü Pazar'da biten hafta. */
export function lastCompleteWeek(today: string = todayTR()): WeekRange {
  return weekOf(addDaysISO(weekStartOf(today), -7));
}

/** Haftanın sınırları Unix saniye olarak (Türkiye = UTC+3, yaz saati yok): [since, until). */
export function weekUnixRange(w: WeekRange): { since: number; until: number } {
  const toUnix = (day: string) => Math.floor(Date.parse(`${day}T00:00:00+03:00`) / 1000);
  return { since: toUnix(w.start), until: toUnix(addDaysISO(w.end, 1)) };
}

/** "24–30 Kas" */
export function weekLabel(w: WeekRange): string {
  const fmt = (d: string, month: boolean) =>
    new Date(`${d}T12:00:00Z`).toLocaleDateString('tr-TR', { day: 'numeric', ...(month ? { month: 'short' } : {}), timeZone: 'UTC' });
  const sameMonth = w.start.slice(0, 7) === w.end.slice(0, 7);
  return `${fmt(w.start, !sameMonth)}–${fmt(w.end, true)}`;
}

// -- doğrulama -----------------------------------------------------------------

export function metricDef(platform: WeeklyPlatform, key: string): WeeklyMetricDef | undefined {
  return WEEKLY_METRICS[platform].find((m) => m.key === key);
}

/** Yazılacak değerler: platformun bilinen anahtarları, negatif olmayan tam sayılar. */
export function valuesSchema(platform: WeeklyPlatform) {
  const keys = WEEKLY_METRICS[platform].map((m) => m.key) as [string, ...string[]];
  // Zod 4: z.record(z.enum) bütün anahtarları ZORUNLU sayar; kısmi yazma için partialRecord.
  return z
    .partialRecord(z.enum(keys), z.number().int().nonnegative())
    .refine((v) => Object.keys(v).length > 0, 'boş')
    .transform((v) => v as Record<string, number>);
}

// -- tamamlanma --------------------------------------------------------------

export interface WeeklyPlatformStatus {
  platform: WeeklyPlatform;
  missingApi: string[];
  missingBrowser: string[];
}

/** Hangi platformun hangi zorunlu alanı eksik — kaynağa göre ayrılmış. */
export function weekCompleteness(rows: { platform: string; metrics: WeeklyValues }[]): WeeklyPlatformStatus[] {
  return WEEKLY_PLATFORMS.map((platform) => {
    const have = rows.find((r) => r.platform === platform)?.metrics ?? {};
    const missing = WEEKLY_METRICS[platform].filter((m) => !m.optional && typeof have[m.key] !== 'number');
    return {
      platform,
      missingApi: missing.filter((m) => m.source === 'api').map((m) => m.key),
      missingBrowser: PAUSED_PLATFORMS.has(platform) ? [] : missing.filter((m) => m.source === 'tarayici').map((m) => m.key),
    };
  });
}

export function isWeekComplete(status: WeeklyPlatformStatus[]): boolean {
  return status.every((s) => s.missingApi.length === 0 && s.missingBrowser.length === 0);
}
