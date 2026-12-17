/**
 * Skorlu YouTube ve Instagram listelerini "Ne tutuyor?" girdisine çevirir.
 * Canlı yayın girmez; yayın tarihi olmayan kayıt atlanır.
 */

import type { PerfItem } from '@/lib/what-works';
import { VIDEO_GENRE_LABELS, type ScoredVideo } from './perf.constants';
import { IG_GENRE_LABELS, type ScoredMedia } from './ig-perf.constants';

const TITLE_MAX = 90;

export function toPerfItems(videos: ScoredVideo[], media: ScoredMedia[]): PerfItem[] {
  const yt: PerfItem[] = videos
    .filter((v) => v.content_type !== 'live' && v.published_at)
    .map((v) => ({
      id: `yt:${v.video_id}`,
      title: v.title,
      text: v.title,
      views: v.view_count,
      kind: v.content_type === 'short' ? 'yt_short' : 'yt_video',
      genre: VIDEO_GENRE_LABELS[v.effective_genre],
      publishedAt: v.published_at as string,
      url: `https://www.youtube.com/watch?v=${v.video_id}`,
    }));
  const ig: PerfItem[] = media
    .filter((m) => m.published_at && m.view_count > 0)
    .map((m) => ({
      id: `ig:${m.media_id}`,
      title: (m.caption ?? '').split('\n')[0].slice(0, TITLE_MAX) || 'Açıklamasız gönderi',
      text: m.caption ?? '',
      views: m.view_count,
      kind: m.content_type === 'post' ? 'ig_post' : m.content_type === 'carousel' ? 'ig_carousel' : 'ig_reels',
      genre: IG_GENRE_LABELS[m.effective_genre],
      publishedAt: m.published_at as string,
      url: m.permalink,
    }));
  return [...yt, ...ig];
}
