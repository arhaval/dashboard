/**
 * "Tutar mı?" modelinin verisi: yazıya dökülmüş Reels'ler. Kurallar
 * `src/lib/content-forecast.ts`'te; burada yalnız okuma var.
 */

import { createAdminClient } from '@/lib/supabase/admin';
import {
  buildForecastModel,
  forecastAccuracy,
  type ForecastAccuracy,
  type ForecastModel,
  type ForecastRow,
} from '@/lib/content-forecast';

async function reelRows(): Promise<ForecastRow[]> {
  const admin = createAdminClient();
  const { data, error } = await admin.from('instagram_media')
    .select('caption, transcript, view_count, published_at')
    .eq('content_type', 'reels').not('transcript', 'is', null);
  if (error) throw new Error(error.message);
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    // Açıklamanın ilk satırı Reels'in başlığıdır; konu oradan da aranır.
    title: String(r.caption ?? '').split('\n')[0],
    text: String(r.transcript),
    views: Number(r.view_count ?? 0),
    publishedAt: String(r.published_at),
  }));
}

export const contentForecastService = {
  async model(): Promise<ForecastModel | null> {
    return buildForecastModel(await reelRows());
  },

  async accuracy(): Promise<ForecastAccuracy | null> {
    return forecastAccuracy(await reelRows());
  },
};
