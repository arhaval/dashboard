/**
 * Video performance read + scoring service.
 * Score is computed HERE in code (never by Claude):
 *   score = this video's views / average views of the SAME content type.
 * A content type with fewer than MIN_SAMPLE_PER_TYPE videos is "collecting"
 * (no score) to avoid misleading numbers from tiny samples.
 */

import { createClient } from '@/lib/supabase/server';
import type { ReadClient } from '@/lib/supabase/read-client';
import {
  MIN_SAMPLE_PER_TYPE,
  scoreToLabel,
  classifyVideoGenre,
  type VideoPerformance,
  type ScoredVideo,
  type VideoGenre,
} from '@/app/(dashboard)/icerik-performansi/perf.constants';

export const videoPerformanceService = {
  /**
   * `db` verilmezse oturum istemcisi kullanılır (sayfalar böyle çağırır).
   * Oturumsuz çalışan uçlar (cron, /api/ingest) admin istemcisini geçmeli:
   * RLS yüzünden oturumsuz okuma BOŞ döner, hata da vermez.
   */
  async getAllScored(db?: ReadClient): Promise<ScoredVideo[]> {
    const supabase = db ?? (await createClient());
    const { data, error } = await supabase
      .from('video_performance')
      .select('*')
      .order('published_at', { ascending: false });

    if (error || !data) return [];

    const videos = data as VideoPerformance[];

    // Effective genre = stored genre (respects manual lock) or auto-classified.
    const genreOf = (v: VideoPerformance): VideoGenre =>
      v.genre ?? classifyVideoGenre(v.title, v.content_type, v.duration_seconds);

    // Group by genre; average excludes 0-view items (upcoming/unwatched)
    const byGenre = new Map<VideoGenre, VideoPerformance[]>();
    for (const v of videos) {
      const g = genreOf(v);
      const arr = byGenre.get(g) ?? [];
      arr.push(v);
      byGenre.set(g, arr);
    }

    const genreCount = new Map<VideoGenre, number>();
    const genreAvg = new Map<VideoGenre, number>();
    for (const [genre, arr] of byGenre) {
      genreCount.set(genre, arr.length);
      const watched = arr.filter((v) => Number(v.view_count) > 0);
      const avg =
        watched.length > 0
          ? watched.reduce((s, v) => s + Number(v.view_count), 0) / watched.length
          : 0;
      genreAvg.set(genre, avg);
    }

    return videos.map((v): ScoredVideo => {
      const g = genreOf(v);
      const count = genreCount.get(g) ?? 0;
      if (count < MIN_SAMPLE_PER_TYPE) {
        return { ...v, effective_genre: g, score: null, label: 'COLLECTING', type_avg_views: null };
      }
      const avg = genreAvg.get(g) ?? 0;
      const score = avg > 0 ? Number(v.view_count) / avg : 0;
      return { ...v, effective_genre: g, score, label: scoreToLabel(score), type_avg_views: avg };
    });
  },

  async getById(videoId: string): Promise<VideoPerformance | null> {
    const supabase = await createClient();
    const { data } = await supabase
      .from('video_performance')
      .select('*')
      .eq('video_id', videoId)
      .single();
    return (data as VideoPerformance) ?? null;
  },
};
