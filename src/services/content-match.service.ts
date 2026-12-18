/**
 * Pano kartlarını yayınlanan videolara bağlar ve kartın sonucunu verir.
 *
 * Bağ, kartın yayın kaydıdır (`content_publications`, kart × platform tekil);
 * İçerik etkisi sayfası da aynı satırları okur. Bu servis yalnız BOŞLUĞU
 * doldurur: elle girilmiş bağlantının üstüne yazmaz, bir videoyu iki karta
 * bağlamaz. Kurallar `src/lib/content-match.ts`'te.
 */

import { createAdminClient } from '@/lib/supabase/admin';
import { bestReelFor, shortcodeOf, youtubeTwin, type CardResult } from '@/lib/content-match';

export type { CardResult };
import { MIN_AGE_DAYS, WINDOW_DAYS, median } from '@/lib/what-works';
import { contentQueueService } from '@/services/content-queue.service';
import type { PublicationInput } from '@/app/(dashboard)/icerik-plani/content-queue.constants';

const DAY_MS = 86_400_000;

type Row = Record<string, unknown>;

interface Reel {
  shortcode: string;
  permalink: string;
  transcript: string;
  publishedAt: string;
  durationSeconds: number | null;
  views: number | null;
}

interface Short {
  videoId: string;
  publishedAt: string;
  durationSeconds: number | null;
}

export interface LinkReport {
  instagram: number;
  youtube: number;
  /** Bağlanan kartların adları (cron çıktısında okunur). */
  cards: string[];
}

const num = (v: unknown): number | null => (v == null ? null : Number(v));
/** Birin altında iki hane: 0,02 kat "0" görünmesin. */
const roundRatio = (v: number) => (v < 1 ? Math.round(v * 100) / 100 : Math.round(v * 10) / 10);

/** Son bir yılın olgun içeriklerinin ortancası (kat hesabının paydası). */
function peerMedian(rows: Row[], now: number): number | null {
  const views = rows
    .filter((r) => {
      const age = (now - Date.parse(String(r.published_at))) / DAY_MS;
      return age >= MIN_AGE_DAYS && age <= WINDOW_DAYS && Number(r.view_count) > 0;
    })
    .map((r) => Number(r.view_count));
  return views.length ? median(views) : null;
}

function ratioFor(views: number | null, publishedAt: string, peers: number | null, now: number): number | null {
  if (views == null || !peers) return null;
  if ((now - Date.parse(publishedAt)) / DAY_MS < MIN_AGE_DAYS) return null;
  return roundRatio(views / peers);
}

export const contentMatchService = {
  /** Metni olan kartların eksik Instagram ve YouTube bağlarını doldurur. */
  async linkCards(): Promise<LinkReport> {
    const admin = createAdminClient();
    const [cardsRes, pubsRes, reelsRes, shortsRes] = await Promise.all([
      admin.from('content_queue').select('id, title, content_text, created_at').neq('stage', 'FIKIR').not('content_text', 'is', null),
      admin.from('content_publications').select('content_queue_id, platform, external_id'),
      admin.from('instagram_media').select('permalink, transcript, published_at, duration_seconds, view_count')
        .eq('content_type', 'reels').not('transcript', 'is', null),
      admin.from('video_performance').select('video_id, published_at, duration_seconds').eq('content_type', 'short'),
    ]);
    for (const r of [cardsRes, pubsRes, reelsRes, shortsRes]) if (r.error) throw new Error(r.error.message);

    const reels: Reel[] = ((reelsRes.data ?? []) as Row[]).flatMap((r) => {
      const shortcode = shortcodeOf(r.permalink as string | null);
      return shortcode && r.published_at ? [{
        shortcode,
        permalink: String(r.permalink),
        transcript: String(r.transcript),
        publishedAt: String(r.published_at),
        durationSeconds: num(r.duration_seconds),
        views: num(r.view_count),
      }] : [];
    });
    const shorts: Short[] = ((shortsRes.data ?? []) as Row[]).map((v) => ({
      videoId: String(v.video_id),
      publishedAt: String(v.published_at),
      durationSeconds: num(v.duration_seconds),
    }));

    // Bir video tek karta aittir: elle bağlananlar baştan dolu sayılır.
    const linked = new Map<string, Record<string, string>>();
    const taken = new Set<string>();
    for (const p of (pubsRes.data ?? []) as Row[]) {
      if (!p.external_id) continue;
      const card = String(p.content_queue_id);
      linked.set(card, { ...(linked.get(card) ?? {}), [String(p.platform)]: String(p.external_id) });
      taken.add(`${p.platform}:${p.external_id}`);
    }

    const report: LinkReport = { instagram: 0, youtube: 0, cards: [] };
    for (const c of (cardsRes.data ?? []) as Row[]) {
      const id = String(c.id);
      const have = linked.get(id) ?? {};
      const writes: { platform: 'INSTAGRAM' | 'YOUTUBE'; url: string; external_id: string }[] = [];

      let reel = have.INSTAGRAM ? reels.find((r) => r.shortcode === have.INSTAGRAM) ?? null : null;
      if (!have.INSTAGRAM) {
        const free = reels.filter((r) => !taken.has(`INSTAGRAM:${r.shortcode}`));
        reel = bestReelFor({ text: String(c.content_text), createdAt: String(c.created_at) }, free)?.reel ?? null;
        if (reel) writes.push({ platform: 'INSTAGRAM', url: reel.permalink, external_id: reel.shortcode });
      }
      if (!have.YOUTUBE && reel) {
        const twin = youtubeTwin(reel, shorts.filter((v) => !taken.has(`YOUTUBE:${v.videoId}`)));
        if (twin) writes.push({ platform: 'YOUTUBE', url: `https://www.youtube.com/shorts/${twin.videoId}`, external_id: twin.videoId });
      }
      if (writes.length === 0) continue;

      const { error } = await admin.from('content_publications').upsert(
        writes.map((w) => ({ content_queue_id: id, ...w, updated_at: new Date().toISOString() })),
        { onConflict: 'content_queue_id,platform' },
      );
      if (error) throw new Error(error.message);
      for (const w of writes) {
        taken.add(`${w.platform}:${w.external_id}`);
        if (w.platform === 'INSTAGRAM') report.instagram += 1; else report.youtube += 1;
      }
      report.cards.push(String(c.title));
      // Kütüphanedeki videoya kartın metnini de yaz (elle bağlamadaki gibi).
      await contentQueueService.linkScriptToContent(
        // linkScriptToContent yalnız platform ve kimliği okur (relinkPublishedScripts gibi).
        writes.map((w) => ({ platform: w.platform, external_id: w.external_id }) as PublicationInput),
        String(c.content_text),
      );
    }
    return report;
  },

  /** Kartın bağlı Instagram ve YouTube videolarının sonucu. Bağ yoksa boş. */
  async resultsForCard(cardId: string, now: number = Date.now()): Promise<CardResult[]> {
    const admin = createAdminClient();
    const { data: pubs } = await admin.from('content_publications').select('platform, external_id')
      .eq('content_queue_id', cardId).in('platform', ['INSTAGRAM', 'YOUTUBE']).not('external_id', 'is', null);
    const ig = ((pubs ?? []) as Row[]).find((p) => p.platform === 'INSTAGRAM')?.external_id as string | undefined;
    const yt = ((pubs ?? []) as Row[]).find((p) => p.platform === 'YOUTUBE')?.external_id as string | undefined;
    const results: CardResult[] = [];

    if (ig) {
      const { data: media } = await admin.from('instagram_media')
        .select('permalink, content_type, published_at, view_count, skip_rate, avg_watch_seconds, duration_seconds')
        .ilike('permalink', `%/${ig}/%`).maybeSingle();
      if (media) {
        const m = media as Row;
        const { data: peers } = await admin.from('instagram_media').select('view_count, published_at').eq('content_type', String(m.content_type));
        const views = num(m.view_count);
        const watch = num(m.avg_watch_seconds);
        const dur = num(m.duration_seconds);
        results.push({
          platform: 'INSTAGRAM',
          url: String(m.permalink),
          publishedAt: String(m.published_at),
          views,
          ratio: ratioFor(views, String(m.published_at), peerMedian((peers ?? []) as Row[], now), now),
          skipRate: num(m.skip_rate),
          watchPct: watch != null && dur ? Math.min(100, Math.round((watch / dur) * 100)) : null,
        });
      }
    }

    if (yt) {
      const { data: video } = await admin.from('video_performance')
        .select('video_id, content_type, published_at, view_count, avg_view_pct').eq('video_id', yt).maybeSingle();
      if (video) {
        const v = video as Row;
        const { data: peers } = await admin.from('video_performance').select('view_count, published_at').eq('content_type', String(v.content_type));
        const views = num(v.view_count);
        const pct = num(v.avg_view_pct);
        results.push({
          platform: 'YOUTUBE',
          url: v.content_type === 'short' ? `https://www.youtube.com/shorts/${yt}` : `https://youtu.be/${yt}`,
          publishedAt: String(v.published_at),
          views,
          ratio: ratioFor(views, String(v.published_at), peerMedian((peers ?? []) as Row[], now), now),
          skipRate: null,
          watchPct: pct == null ? null : Math.round(pct),
        });
      }
    }
    return results;
  },
};
