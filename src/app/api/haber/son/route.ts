/**
 * Dış akıştan gelen son haberler — anlık bildirim için.
 *
 *   GET /api/haber/son?since=<ISO>
 *
 * Panel açıkken dakikada bir sorulur; `since`'ten yeni haber varsa döner.
 * Oturum zorunlu: haber ekibe açık ama dışarıya değil.
 *
 * Neden Supabase realtime değil: ideas RLS altında ve panel onu yalnız admin
 * istemcisiyle okuyor; tarayıcıdaki oturum istemcisi satırları göremediği için
 * realtime da bir şey taşımazdı. Tek indeksli sorgu, dakikada bir, yeterli.
 */

import { createAdminClient } from '@/lib/supabase/admin';
import { userService } from '@/services';

export const dynamic = 'force-dynamic';

/** Bir istekte dönen en fazla haber; bildirimde sayısı yazar. */
const LIMIT = 50;

export async function GET(request: Request) {
  const user = await userService.getCurrentUser();
  if (!user) return Response.json({ error: 'Yetkisiz' }, { status: 401 });

  const since = new URL(request.url).searchParams.get('since');
  const db = createAdminClient();

  const simdi = new Date().toISOString();

  // since yoksa bu ilk sorudur: hiçbir şey bildirme, yalnız başlangıç anını
  // ver. Aksi hâlde panel her açıldığında dünkü haber yeniden fırlardı.
  if (!since || Number.isNaN(Date.parse(since))) {
    return Response.json({ news: [], now: simdi });
  }

  const { data, error } = await db
    .from('ideas')
    .select('id, title, source_url, created_at, x_posts(tweet_id)')
    .eq('source', 'grok')
    .eq('status', 'OPEN')
    // Kopyası gelen ya da tweet'i atılmış haber duyurulmaz.
    .is('news_decision', null)
    .is('x_posts', null)
    .gt('created_at', since)
    .order('created_at', { ascending: false })
    .limit(LIMIT);

  if (error) return Response.json({ error: error.message }, { status: 500 });

  // `now` istemciye geri döner ve bir sonraki soruda since olur: saat farkı
  // sorunu olmasın diye zamanı hep sunucu veriyor.
  return Response.json({ news: data ?? [], now: simdi });
}
