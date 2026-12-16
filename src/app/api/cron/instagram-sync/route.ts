/**
 * Instagram gönderilerini her gün çeker (Vercel Cron).
 *
 * Ayrı görev: youtube-sync zaten süre sınırına yakın çalışıyor. Eskiden tam
 * çekim yalnız "Senkronla" düğmesindeydi; düğmeye basılmayınca liste haftalarca
 * eski kalıyor ve ekranda bu belli olmuyordu. Eksik çekim başarı sayılmaz.
 */

import { instagramService } from '@/services/instagram.service';
import { denyCron } from '@/lib/cron-auth';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request: Request) {
  const denied = denyCron(request);
  if (denied) return denied;

  const result = await instagramService.syncMedia().catch((e: unknown) => ({
    synced: 0, views: 0, error: e instanceof Error ? e.message : 'Instagram çekimi başarısız',
  }));
  const error = result.error ?? (result.synced === 0 ? 'Hiç gönderi gelmedi' : undefined);
  const partial = !error && result.views === 0;
  if (error || partial) console.error('[instagram-sync]', error ?? 'izlenme sayıları alınamadı');

  const outcome = error ? 'FAILED' : partial ? 'PARTIAL_SUCCESS' : 'SUCCESS';
  return Response.json(
    { outcome, ...result, error, at: new Date().toISOString() },
    { status: error ? 500 : partial ? 207 : 200 }
  );
}
