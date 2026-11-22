/**
 * Veri tazeliği — okuma katmanı.
 *
 * Panelin kendi verisine ne kadar güvenebileceğini tek bir yerden söyler.
 * İki kaynağı birleştirir, çünkü platformların veri yolu farklı:
 *
 *  - YouTube / Instagram: API'den otomatik gelir → `integration_health`
 *    (son başarılı senkronizasyon, yetki durumu)
 *  - X / TikTok / Kick / Twitch / Website: elle girilir → `social_monthly_metrics`
 *    (veri girilmiş en son ay)
 *
 * Karar mantığı saf katmanda (`@/constants/data-freshness`); burada yalnızca
 * okuma ve eşleme var.
 */

import { createClient } from '@/lib/supabase/server';
import { METRICS_PLATFORMS } from '@/constants';
import {
  FRESHNESS_SIGNAL_COLUMNS,
  classifyAuto,
  classifyManual,
  freshnessSummary,
  isAutoPlatform,
  sortByUrgency,
  type FreshnessSummary,
  type PlatformFreshness,
} from '@/constants/data-freshness';
import { integrationHealthService } from './integration-health.service';

export interface DataFreshnessReport {
  /** Aciliyete göre sıralı — sorunlu olan başta, takip edilmeyen sonda. */
  platforms: PlatformFreshness[];
  summary: FreshnessSummary;
}

/** Elle girilen platformlar için: veri taşıyan EN SON ay. */
async function lastManualMonths(): Promise<Record<string, string>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('social_monthly_metrics')
    .select(['platform', 'month', ...FRESHNESS_SIGNAL_COLUMNS].join(', '))
    .order('month', { ascending: false });

  if (error || !data) return {};

  const latest: Record<string, string> = {};
  for (const row of data as unknown as Array<Record<string, unknown>>) {
    const platform = String(row.platform ?? '');
    const month = String(row.month ?? '');
    if (!platform || !month) continue;
    // Aylar azalan sırada geliyor: ilk dolu satır en yenisidir.
    if (latest[platform]) continue;
    // Satırın var olması yetmez — sıfırlarla açılmış bir ay "veri" değildir.
    const hasData = FRESHNESS_SIGNAL_COLUMNS.some((c) => Number(row[c] ?? 0) > 0);
    if (hasData) latest[platform] = month;
  }
  return latest;
}

export const dataFreshnessService = {
  /**
   * Bütün platformların tazelik durumu.
   *
   * Hiçbir adım diğerini düşürmez: sağlık tablosu migrate edilmemişse otomatik
   * platformlar "hiç veri alınmadı" görünür, elle girilenler yine çalışır.
   */
  async getReport(now: Date = new Date()): Promise<DataFreshnessReport> {
    const [health, manualMonths] = await Promise.all([
      integrationHealthService.getPlatformHealth().catch(() => []),
      lastManualMonths().catch(() => ({} as Record<string, string>)),
    ]);

    const currentMonth = now.toISOString().slice(0, 7);
    const byPlatform = new Map(health.map((h) => [h.platform as string, h]));

    const platforms: PlatformFreshness[] = METRICS_PLATFORMS.map((platform) => {
      if (isAutoPlatform(platform)) {
        const h = byPlatform.get(platform);
        return classifyAuto(
          {
            platform,
            lastSuccessfulSyncAt: h?.lastSuccessfulSyncAt ?? null,
            // DEGRADED "kısmi" demek; sayılar hâlâ geliyor, bu yüzden bozuk saymıyoruz.
            broken: h?.status === 'DISCONNECTED' || h?.status === 'REAUTH_REQUIRED',
            requiresReauthorization: h?.requiresReauthorization ?? false,
          },
          now
        );
      }
      return classifyManual(
        { platform, lastMonthWithData: manualMonths[platform] ?? null },
        currentMonth
      );
    });

    return { platforms: sortByUrgency(platforms), summary: freshnessSummary(platforms) };
  },
};

export type { PlatformFreshness, FreshnessSummary };
