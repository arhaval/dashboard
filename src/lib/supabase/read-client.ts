/**
 * Yalnız OKUMA için istemci tipi: oturum istemcisi ya da admin istemcisi.
 *
 * Sayfalar oturum istemcisiyle okur (RLS geçerli). Oturumsuz çalışan uçlar
 * (cron, /api/ingest) admin istemcisini GEÇMEK ZORUNDA: RLS altında
 * oturumsuz okuma boş döner ve HATA VERMEZ — sessizce sıfır satır, bu da
 * "veri yok" diye yorumlanır. (31 Ara 2026: video öğrenme ucu tam olarak
 * bu yüzden 0 içerik görüyordu.)
 */

import type { createAdminClient } from '@/lib/supabase/admin';
import type { createClient } from '@/lib/supabase/server';

export type AdminClient = ReturnType<typeof createAdminClient>;
export type SessionClient = Awaited<ReturnType<typeof createClient>>;

/** İkisinden biri; servisler okurken ayrımı bilmek zorunda değil. */
export type ReadClient = AdminClient | SessionClient;
