/**
 * Haftalık sosyal medya metrikleri — okuma, birleştirerek yazma, API toplama.
 * Tanımlar ve saf hesap: src/lib/social-weekly.ts.
 *
 * Yazma BİRLEŞTİRİR: bir platformun satırına yalnız verilen anahtarlar yazılır,
 * diğerleri korunur (API sabah yazar, Claude tarayıcıdan akşam ekler).
 *
 * Takipçi sayısı haftanın SONUNDAKİ değerdir; API yalnız "şu anki" sayıyı
 * verdiği için ilk yazılan kalır (sunucu Pazartesi sabahı yazar = Pazar gecesi).
 * Sonraki günlerin büyümesi geçen haftaya karışmasın.
 */

import { createAdminClient } from '@/lib/supabase/admin';
import { youtubeAnalyticsService } from '@/services/youtube-analytics.service';
import { instagramService } from '@/services/instagram.service';
import { channelStatsService } from '@/services/channel-stats.service';
import {
  WEEKLY_PLATFORMS,
  valuesSchema,
  weekUnixRange,
  type WeekRange,
  type WeeklyPlatform,
  type WeeklySource,
  type WeeklyValues,
} from '@/lib/social-weekly';

export interface WeeklyRow {
  week_start: string;
  platform: WeeklyPlatform;
  metrics: WeeklyValues;
  sources: Record<string, WeeklySource>;
  notes: string | null;
  updated_at: string;
}

export interface ApiCollectResult {
  platform: WeeklyPlatform;
  ok: boolean;
  written?: string[];
  error?: string;
}

const TABLE = 'social_weekly_metrics';

export const socialWeeklyService = {
  async getWeek(weekStart: string): Promise<WeeklyRow[]> {
    const { data, error } = await createAdminClient().from(TABLE).select('*').eq('week_start', weekStart);
    if (error) throw new Error(error.message);
    return (data ?? []) as WeeklyRow[];
  },

  /**
   * Bir platformun haftalık satırına değer yazar (birleştirerek).
   * `keepExisting`: verilen anahtarlardan zaten dolu olanlara dokunma (takipçi için).
   */
  async upsert(input: {
    weekStart: string;
    platform: WeeklyPlatform;
    values: WeeklyValues;
    source: WeeklySource;
    notes?: string;
    keepExisting?: string[];
  }): Promise<string[]> {
    const values = valuesSchema(input.platform).parse(input.values);
    const admin = createAdminClient();
    const { data: existing, error: readError } = await admin
      .from(TABLE)
      .select('id, metrics, sources, notes')
      .eq('week_start', input.weekStart)
      .eq('platform', input.platform)
      .maybeSingle();
    if (readError) throw new Error(readError.message);

    const oldMetrics = (existing?.metrics ?? {}) as WeeklyValues;
    const keep = new Set(input.keepExisting ?? []);
    const toWrite = Object.fromEntries(
      Object.entries(values).filter(([k]) => !(keep.has(k) && typeof oldMetrics[k] === 'number'))
    );
    const written = Object.keys(toWrite);
    if (written.length === 0) return [];

    const row = {
      metrics: { ...oldMetrics, ...toWrite },
      sources: { ...((existing?.sources ?? {}) as Record<string, WeeklySource>), ...Object.fromEntries(written.map((k) => [k, input.source])) },
      notes: input.notes ?? existing?.notes ?? null,
      updated_at: new Date().toISOString(),
    };
    const { error } = existing
      ? await admin.from(TABLE).update(row).eq('id', existing.id)
      : await admin.from(TABLE).insert({ week_start: input.weekStart, platform: input.platform, ...row });
    if (error) throw new Error(error.message);
    return written;
  },

  /** API'den gelenleri yazar: YouTube, Instagram, Twitch/Kick takipçi. Bir platform düşerse diğerleri yine yazılır. */
  async collectApi(week: WeekRange): Promise<ApiCollectResult[]> {
    const write = (platform: WeeklyPlatform, values: WeeklyValues) =>
      this.upsert({ weekStart: week.start, platform, values, source: 'api', keepExisting: ['followers_total'] });

    const jobs: Record<string, () => Promise<string[]>> = {
      YOUTUBE: async () => {
        const { token, reason, detail } = await youtubeAnalyticsService.getAccessTokenDetailed();
        if (!token) throw new Error(`YouTube erişimi yok (${reason}: ${detail})`);
        const t = await youtubeAnalyticsService.queryContentTypes(token, week.start, week.end);
        if (!t) throw new Error('YouTube Analytics yanıt vermedi');
        const subs = await youtubeAnalyticsService.fetchSubscribers();
        return write('YOUTUBE', {
          video_views: t.video_views,
          shorts_views: t.shorts_views,
          live_views: t.live_views,
          likes: t.total_likes,
          comments: t.total_comments,
          ...(subs ? { followers_total: subs } : {}),
        });
      },
      INSTAGRAM: async () => {
        const { since, until } = weekUnixRange(week);
        const t = await instagramService.queryRange(since, until);
        if (!t) throw new Error('Instagram bağlı değil ya da yanıt vermedi');
        const followers = await instagramService.fetchFollowers();
        return write('INSTAGRAM', { ...t, ...(followers ? { followers_total: followers } : {}) });
      },
      TWITCH: async () => write('TWITCH', { followers_total: await channelStatsService.fetchFollowers('TWITCH') }),
      KICK: async () => write('KICK', { followers_total: await channelStatsService.fetchFollowers('KICK') }),
    };

    return Promise.all(
      WEEKLY_PLATFORMS.filter((p) => jobs[p]).map(async (platform): Promise<ApiCollectResult> => {
        try {
          return { platform, ok: true, written: await jobs[platform]() };
        } catch (e) {
          return { platform, ok: false, error: e instanceof Error ? e.message : 'bilinmeyen hata' };
        }
      })
    );
  },
};
