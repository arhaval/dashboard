/**
 * İçerik başına izlenme kalitesini (giriş + kurgu) çeker ve `video_performance`
 * / `instagram_media` satırlarına yazar. Kurallar `src/lib/content-insights.ts`.
 * Her sabah `/api/cron/content-insights` çağırır; geçmiş, sınır dolana kadar
 * her çalışmada biraz daha doldurulur.
 */

import { createAdminClient } from '@/lib/supabase/admin';
import { instagramService } from './instagram.service';
import { requestInsights } from './instagram-insights.service';
import { youtubeAnalyticsService } from './youtube-analytics.service';
import {
  IG_INSIGHT_METRICS, IG_OPTIONAL_METRIC, igInsightColumns, isIgInsightKind, pickDue, ytInsightColumns,
} from '@/lib/content-insights';

/** Bir çalışmada sorulacak en fazla Instagram gönderisi (rate limit). */
export const IG_RUN_LIMIT = 150;
const IG_PARALLEL = 5;

export interface InsightSyncResult {
  updated: number;
  failed: number;
  error?: string;
}

interface IgRow { media_id: string; content_type: string | null; published_at: string | null; insights_synced_at: string | null }
interface YtRow { video_id: string; published_at: string | null }

export const contentInsightsService = {
  async syncInstagram(limit: number = IG_RUN_LIMIT, now: number = Date.now()): Promise<InsightSyncResult> {
    const auth = await instagramService.getValidToken();
    if (!auth) return { updated: 0, failed: 0, error: 'Instagram bağlı değil' };

    const admin = createAdminClient();
    const { data, error } = await admin
      .from('instagram_media')
      .select('media_id, content_type, published_at, insights_synced_at')
      .in('content_type', Object.keys(IG_INSIGHT_METRICS));
    if (error) return { updated: 0, failed: 0, error: error.message };

    const due = pickDue(
      ((data ?? []) as IgRow[]).map((r) => ({ ...r, id: r.media_id, publishedAt: r.published_at, syncedAt: r.insights_synced_at })),
      now,
      limit,
    );

    let updated = 0;
    let failed = 0;
    for (let i = 0; i < due.length; i += IG_PARALLEL) {
      await Promise.all(due.slice(i, i + IG_PARALLEL).map(async (row) => {
        if (!isIgInsightKind(row.content_type)) return;
        const metrics = [...IG_INSIGHT_METRICS[row.content_type]];
        let res = await requestInsights(row.media_id, metrics, auth.token);
        if (!res.ok && metrics.includes(IG_OPTIONAL_METRIC)) {
          res = await requestInsights(row.media_id, metrics.filter((m) => m !== IG_OPTIONAL_METRIC), auth.token);
        }
        if (!res.ok) { failed += 1; return; }
        const { error: upErr } = await admin
          .from('instagram_media')
          .update({ ...igInsightColumns(res.values), insights_synced_at: new Date(now).toISOString() })
          .eq('media_id', row.media_id);
        if (upErr) failed += 1; else updated += 1;
      }));
    }
    return { updated, failed };
  },

  /** Bütün videolar toplu sorguyla (50'şerli) tek seferde güncellenir. */
  async syncYoutube(now: number = Date.now()): Promise<InsightSyncResult> {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from('video_performance')
      .select('video_id, published_at')
      .neq('content_type', 'live')
      .not('published_at', 'is', null);
    if (error) return { updated: 0, failed: 0, error: error.message };
    const rows = (data ?? []) as YtRow[];
    if (rows.length === 0) return { updated: 0, failed: 0 };

    const earliest = rows.reduce((min, r) => ((r.published_at as string) < min ? (r.published_at as string) : min), rows[0].published_at as string);
    const result = await youtubeAnalyticsService.queryVideoMetrics(rows.map((r) => r.video_id), { startDate: earliest });

    let updated = 0;
    let failed = 0;
    const at = new Date(now).toISOString();
    for (const r of result.rows) {
      const { error: upErr } = await admin
        .from('video_performance')
        .update({ ...ytInsightColumns(r.values), insights_synced_at: at })
        .eq('video_id', r.videoId);
      if (upErr) failed += 1; else updated += 1;
    }
    return { updated, failed, error: result.error };
  },
};
