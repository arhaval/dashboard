/**
 * Grok video önerisi üretmeden önce buradan okur: hangi konu, format, süre ve
 * açılış bizde tutuyor; neyi reddettik, ne üretimde, neyi hiç ölçemiyoruz.
 *
 *   GET /api/ingest/video-ogrenilenler
 *   Authorization: Bearer <INGEST_TOKEN>
 *
 * Diğer ingest uçlarıyla aynı sır; yalnız okur, hiçbir şey yazmaz. Ekip,
 * ücret ve finans bilgisi bu uca GİRMEZ.
 */

import { denyIngest } from '@/lib/ingest-auth';
import { videoFeedbackService } from '@/services/video-feedback.service';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request: Request) {
  const denied = denyIngest(request);
  if (denied) return denied;
  try {
    return Response.json(await videoFeedbackService.getLessons());
  } catch {
    return Response.json({ error: 'Dersler okunamadı, birazdan yeniden dene' }, { status: 500 });
  }
}
