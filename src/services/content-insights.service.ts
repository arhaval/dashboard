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
  IG_INSIGHT_METRICS, IG_OPTIONAL_METRIC, igInsightColumns, isIgInsightKind, mp4DurationSeconds, pickDue, pickTranscribeDue,
  retentionCurve, ytInsightColumns,
} from '@/lib/content-insights';
import { CONTENT_TOPICS } from '@/constants/content-topics';
import { OPENAI_TRANSCRIBE_MAX_BYTES, OPENAI_TRANSCRIBE_MODEL, OPENAI_TRANSCRIBE_URL } from './openai.constants';

/** Bir çalışmada sorulacak en fazla Instagram gönderisi (rate limit). */
export const IG_RUN_LIMIT = 150;
const IG_PARALLEL = 5;
/** Bir çalışmada yazıya dökülecek en fazla Reels. */
export const TRANSCRIBE_RUN_LIMIT = 40;
const TRANSCRIBE_PARALLEL = 4;
const GRAPH = 'https://graph.instagram.com';
/** Bir çalışmada süresi okunacak en fazla Reels (dosya indirilir). */
export const DURATION_RUN_LIMIT = 40;
/** Bir çalışmada izlenme eğrisi sorulacak en fazla YouTube videosu. */
export const RETENTION_RUN_LIMIT = 80;
const YT_PARALLEL = 4;

/** Reels dosyasını indirir. Hata metinleri "video" ile başlar: kalıcıdır, tekrar denenmez. */
async function downloadReel(mediaId: string, igToken: string): Promise<{ buf?: ArrayBuffer; error?: string }> {
  const meta = (await (await fetch(`${GRAPH}/${mediaId}?fields=media_url&access_token=${igToken}`)).json()) as { media_url?: string };
  if (!meta.media_url) return { error: 'video adresi yok' };
  const video = await fetch(meta.media_url);
  if (!video.ok) return { error: `video HTTP ${video.status}` };
  return { buf: await video.arrayBuffer() };
}

/**
 * Döküme verilen sözlük: oyuncu ve takım adlarını doğru yazsın ("Zantares" değil
 * "XANTARES"). Ad listesi konu sözlüğünden gelir; yeni isim oraya eklenir.
 */
const TRANSCRIBE_VOCABULARY = `Counter-Strike, CS2, HLTV, Major. ${CONTENT_TOPICS
  .filter((t) => t.group === 'oyuncu' || t.group === 'takim' || t.group === 'turnuva')
  .map((t) => t.label)
  .join(', ')}.`;

/** Reels videosunu indirip seslendirmesini yazıya döker. null: konuşma yok / video alınamadı. */
async function transcribeReel(
  mediaId: string, igToken: string, openaiKey: string,
): Promise<{ text: string | null; duration: number | null; error?: string }> {
  const dl = await downloadReel(mediaId, igToken);
  if (!dl.buf) return { text: null, duration: null, error: dl.error };
  const buf = dl.buf;
  const duration = mp4DurationSeconds(new Uint8Array(buf));
  if (buf.byteLength > OPENAI_TRANSCRIBE_MAX_BYTES) return { text: null, duration, error: 'video çok büyük' };

  const form = new FormData();
  form.append('file', new Blob([buf], { type: 'video/mp4' }), 'reel.mp4');
  form.append('model', OPENAI_TRANSCRIBE_MODEL);
  form.append('language', 'tr');
  form.append('prompt', TRANSCRIBE_VOCABULARY);
  const res = await fetch(OPENAI_TRANSCRIBE_URL, { method: 'POST', headers: { Authorization: `Bearer ${openaiKey}` }, body: form });
  const json = (await res.json().catch(() => ({}))) as { text?: string; error?: { message?: string } };
  if (!res.ok) return { text: null, duration, error: json.error?.message ?? `OpenAI HTTP ${res.status}` };
  return { text: (json.text ?? '').trim() || null, duration };
}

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

  /**
   * Reels seslendirmelerini yazıya döker. Video alınamazsa da işaretlenir ki her
   * sabah tekrar denenmesin; OpenAI hatası işaretlenmez (geçici olabilir).
   */
  async transcribeReels(limit: number = TRANSCRIBE_RUN_LIMIT): Promise<InsightSyncResult> {
    const openaiKey = process.env.OPENAI_API_KEY;
    if (!openaiKey) return { updated: 0, failed: 0, error: 'OPENAI_API_KEY tanımlı değil' };
    const auth = await instagramService.getValidToken();
    if (!auth) return { updated: 0, failed: 0, error: 'Instagram bağlı değil' };

    const admin = createAdminClient();
    const { data, error } = await admin
      .from('instagram_media')
      .select('media_id, published_at, script')
      .eq('content_type', 'reels')
      .is('transcribed_at', null);
    if (error) return { updated: 0, failed: 0, error: error.message };

    const due = pickTranscribeDue(
      ((data ?? []) as { media_id: string; published_at: string | null; script: string | null }[])
        .map((r) => ({ id: r.media_id, publishedAt: r.published_at, hasScript: Boolean(r.script?.trim()) })),
      limit,
    );

    let updated = 0;
    let failed = 0;
    let lastError: string | undefined;
    for (let i = 0; i < due.length; i += TRANSCRIBE_PARALLEL) {
      await Promise.all(due.slice(i, i + TRANSCRIBE_PARALLEL).map(async (row) => {
        const result = await transcribeReel(row.id, auth.token, openaiKey).catch((e: unknown) => ({
          text: null, duration: null, error: e instanceof Error ? e.message : 'döküm başarısız',
        }));
        const openaiFailed = result.error && !['video adresi yok', 'video çok büyük'].includes(result.error) && !result.error.startsWith('video HTTP');
        if (openaiFailed) { failed += 1; lastError = result.error; return; }
        const { error: upErr } = await admin
          .from('instagram_media')
          .update({
            transcript: result.text,
            transcribed_at: new Date().toISOString(),
            ...(result.duration != null ? { duration_seconds: result.duration } : {}),
          })
          .eq('media_id', row.id);
        if (upErr) failed += 1; else updated += 1;
      }));
    }
    return { updated, failed, error: updated === 0 ? lastError : undefined };
  },

  /** Süresi bilinmeyen (döküm bu özellikten önce yapılmış) Reels'lerin süresini dosyadan okur. */
  async fillReelDurations(limit: number = DURATION_RUN_LIMIT): Promise<InsightSyncResult> {
    const auth = await instagramService.getValidToken();
    if (!auth) return { updated: 0, failed: 0, error: 'Instagram bağlı değil' };
    const admin = createAdminClient();
    const { data, error } = await admin
      .from('instagram_media')
      .select('media_id')
      .eq('content_type', 'reels')
      .not('transcribed_at', 'is', null)
      .is('duration_seconds', null)
      .order('published_at', { ascending: false })
      .limit(limit);
    if (error) return { updated: 0, failed: 0, error: error.message };

    let updated = 0;
    let failed = 0;
    const rows = (data ?? []) as { media_id: string }[];
    for (let i = 0; i < rows.length; i += TRANSCRIBE_PARALLEL) {
      await Promise.all(rows.slice(i, i + TRANSCRIBE_PARALLEL).map(async ({ media_id }) => {
        const dl = await downloadReel(media_id, auth.token).catch(() => ({ buf: undefined }));
        const duration = dl.buf ? mp4DurationSeconds(new Uint8Array(dl.buf)) : null;
        if (duration == null) { failed += 1; return; }
        const { error: upErr } = await admin.from('instagram_media').update({ duration_seconds: duration }).eq('media_id', media_id);
        if (upErr) failed += 1; else updated += 1;
      }));
    }
    return { updated, failed };
  },

  /**
   * YouTube izlenme eğrileri. Son {@link REFRESH_DAYS} günün videoları her gün
   * yenilenir, eskiler bir kez çekilir.
   */
  async syncRetention(limit: number = RETENTION_RUN_LIMIT, now: number = Date.now()): Promise<InsightSyncResult> {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from('video_performance')
      .select('video_id, published_at, retention_synced_at')
      .neq('content_type', 'live')
      .not('published_at', 'is', null);
    if (error) return { updated: 0, failed: 0, error: error.message };
    const due = pickDue(
      ((data ?? []) as { video_id: string; published_at: string; retention_synced_at: string | null }[])
        .map((r) => ({ ...r, id: r.video_id, publishedAt: r.published_at, syncedAt: r.retention_synced_at })),
      now,
      limit,
    );

    let updated = 0;
    let failed = 0;
    let lastError: string | undefined;
    const at = new Date(now).toISOString();
    for (let i = 0; i < due.length; i += YT_PARALLEL) {
      await Promise.all(due.slice(i, i + YT_PARALLEL).map(async (row) => {
        const res = await youtubeAnalyticsService.queryRetention(row.video_id, row.published_at);
        if (res.error) { failed += 1; lastError = res.error; return; }
        const curve = retentionCurve(res.headers, res.rows);
        const { error: upErr } = await admin
          .from('video_performance')
          .update({ retention: curve.length ? curve : null, retention_synced_at: at })
          .eq('video_id', row.video_id);
        if (upErr) failed += 1; else updated += 1;
      }));
    }
    return { updated, failed, error: updated === 0 ? lastError : undefined };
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
