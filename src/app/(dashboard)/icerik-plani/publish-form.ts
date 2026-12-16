/** Yayın penceresinin form durumu ⇄ PublicationInput çevrimi (saf; testi check-content-board.ts). */

import {
  MANUAL_METRIC_FIELDS, PUBLISH_PLATFORMS, extractInstagramShortcode, extractYouTubeId, fromLocalDateTimeInput,
  toLocalDateTimeInput, type ContentPlatform, type ManualMetricField, type PublicationInput,
} from './content-queue.constants';

export interface PublishRow {
  platform: ContentPlatform;
  checked: boolean;
  url: string;
  /** datetime-local değeri */
  publishedAt: string;
  metrics: Record<ManualMetricField, string>;
}

const FORMAT_PLATFORM: Record<string, ContentPlatform> = { 'Short / Reels': 'INSTAGRAM', Video: 'YOUTUBE' };

/**
 * Yeni yayında formatın ana platformu işaretli gelir ve tarih "şimdi" olur;
 * düzeltmede kayıttaki değerler aynen gelir (tarihsiz eski kayıt tarihsiz kalır).
 */
export function initialRows(input: { existing: PublicationInput[]; contentType: string | null; now: Date }): PublishRow[] {
  const editing = input.existing.length > 0;
  return PUBLISH_PLATFORMS.map(({ value }) => {
    const prev = input.existing.find((e) => e.platform === value);
    return {
      platform: value,
      checked: editing ? Boolean(prev) : FORMAT_PLATFORM[input.contentType ?? ''] === value,
      url: prev?.url ?? '',
      publishedAt: prev ? toLocalDateTimeInput(prev.published_at) : toLocalDateTimeInput(input.now.toISOString()),
      metrics: Object.fromEntries(MANUAL_METRIC_FIELDS.map((f) => [f.key, prev?.[f.key] == null ? '' : String(prev[f.key])])) as PublishRow['metrics'],
    };
  });
}

const isAuto = (p: ContentPlatform) => PUBLISH_PLATFORMS.find((x) => x.value === p)?.auto ?? false;
const labelOf = (p: ContentPlatform) => PUBLISH_PLATFORMS.find((x) => x.value === p)?.label ?? p;
const numOrNull = (s: string): number | null => (s.trim() ? Number(s) : null);

/** Formu kayda çevirir; tanınmayan bağlantıda hangi platform olduğunu söyler. */
export function rowsToPublications(rows: PublishRow[], existing: PublicationInput[]): { error: string; publications?: undefined } | { error?: undefined; publications: PublicationInput[] } {
  const publications: PublicationInput[] = [];
  for (const row of rows.filter((r) => r.checked)) {
    const url = row.url.trim() || null;
    let external_id: string | null = null;
    if (url && row.platform === 'YOUTUBE') external_id = extractYouTubeId(url);
    if (url && row.platform === 'INSTAGRAM') external_id = extractInstagramShortcode(url);
    if (url && isAuto(row.platform) && !external_id) return { error: `${labelOf(row.platform)} bağlantısı tanınmadı. İçeriğin kendi bağlantısını yapıştır.` };

    const auto = isAuto(row.platform);
    const metric = (key: ManualMetricField) => (auto ? null : numOrNull(row.metrics[key]));
    publications.push({
      platform: row.platform, url, external_id,
      published_at: fromLocalDateTimeInput(row.publishedAt),
      title: existing.find((e) => e.platform === row.platform)?.title ?? null,
      views: metric('views'), likes: metric('likes'), comments: metric('comments'), impressions: metric('impressions'),
      shares: metric('shares'), saves: metric('saves'), followers_gained: metric('followers_gained'),
    });
  }
  return publications.length ? { publications } : { error: 'En az bir platform seç.' };
}
