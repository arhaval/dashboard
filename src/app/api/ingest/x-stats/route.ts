/**
 * X istatistiklerini dışarıdan kabul eder (Grok her gece yazar).
 *
 *   POST /api/ingest/x-stats
 *   Authorization: Bearer <INGEST_TOKEN>
 *   { "week_start": "2026-12-15", "metrics": { ... } }
 *   { "month": "2026-12", "metrics": { ... } }
 *
 * Yeni tablo açılmadı: haftalık social_weekly_metrics (UNIQUE week_start,
 * platform), aylık social_monthly_metrics (UNIQUE month, platform). İkisi de
 * üzerine yazar, ama YALNIZCA gelen alanları — eksik alan mevcut değeri ezmez.
 */

import { createAdminClient } from '@/lib/supabase/admin';
import { denyIngest } from '@/lib/ingest-auth';
import {
  mergeMetrics,
  monthlySchema,
  sanityWarnings,
  weeklySchema,
  writtenKeys,
  type XMetrics,
} from '@/lib/ingest/x-stats';

export const dynamic = 'force-dynamic';

/** Kaynağı işaretler: aynı satıra hem tarayıcıdan hem Grok'tan veri gelebilir. */
const KAYNAK = 'grok';

export async function POST(request: Request) {
  const denied = denyIngest(request);
  if (denied) return denied;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Gövde geçerli JSON değil' }, { status: 400 });
  }

  const haftalik = weeklySchema.safeParse(body);
  const aylik = monthlySchema.safeParse(body);

  if (!haftalik.success && !aylik.success) {
    return Response.json(
      {
        error: 'Geçersiz gövde: week_start (YYYY-MM-DD, Pazartesi) ya da month (YYYY-MM) gerekli',
        details: haftalik.error.issues.concat(aylik.error.issues).map((i) => i.message),
      },
      { status: 400 }
    );
  }

  const db = createAdminClient();

  try {
    if (haftalik.success) {
      const { week_start, metrics } = haftalik.data;

      const { data: mevcut, error: okumaHatasi } = await db
        .from('social_weekly_metrics')
        .select('metrics, sources')
        .eq('week_start', week_start)
        .eq('platform', 'X')
        .maybeSingle();
      if (okumaHatasi) return Response.json({ error: okumaHatasi.message }, { status: 500 });

      const oncekiMetrics = (mevcut?.metrics ?? null) as XMetrics | null;
      const warnings = sanityWarnings(oncekiMetrics, metrics);
      const yazilan = writtenKeys(metrics);

      // Hangi alanın kaynağı kim: tarayıcıdan gelen değerler korunur, yalnızca
      // Grok'un yazdıkları onun adına işaretlenir.
      const sources = { ...((mevcut?.sources ?? {}) as Record<string, string>) };
      for (const key of yazilan) sources[key] = KAYNAK;

      const { error } = await db.from('social_weekly_metrics').upsert(
        {
          week_start,
          platform: 'X',
          metrics: mergeMetrics(oncekiMetrics, metrics),
          sources,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'week_start,platform' }
      );
      if (error) return Response.json({ error: error.message }, { status: 500 });

      return Response.json({ ok: true, period: 'weekly', week_start, written: yazilan, warnings });
    }

    const { month, metrics } = aylik.data!;

    const { data: mevcut, error: okumaHatasi } = await db
      .from('social_monthly_metrics')
      .select('*')
      .eq('month', month)
      .eq('platform', 'X')
      .maybeSingle();
    if (okumaHatasi) return Response.json({ error: okumaHatasi.message }, { status: 500 });

    // Aylık tabloda metrikler JSONB değil, düz kolonlar. Eksik alanı hiç
    // göndermiyoruz ki upsert mevcut değeri ezmesin.
    const oncekiMetrics = (mevcut ?? null) as XMetrics | null;
    const warnings = sanityWarnings(oncekiMetrics, metrics);
    const yazilan = writtenKeys(metrics);

    const satir: Record<string, unknown> = {
      month,
      platform: 'X',
      updated_at: new Date().toISOString(),
    };
    for (const key of yazilan) satir[key] = metrics[key];

    const { error } = await db
      .from('social_monthly_metrics')
      .upsert(satir, { onConflict: 'month,platform' });
    if (error) return Response.json({ error: error.message }, { status: 500 });

    return Response.json({ ok: true, period: 'monthly', month, written: yazilan, warnings });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
