/**
 * Grok haber seçmeden önce buradan okur: hangi konu ve anlatım bizde tutuyor.
 *
 *   GET /api/ingest/ogrenilenler
 *   Authorization: Bearer <INGEST_TOKEN>
 *
 * Diğer ingest uçlarıyla aynı sır; yalnız okur, hiçbir şey yazmaz.
 */

import { denyIngest } from '@/lib/ingest-auth';
import { xFeedbackService } from '@/services/x-feedback.service';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const denied = denyIngest(request);
  if (denied) return denied;
  try {
    return Response.json(await xFeedbackService.getLessons());
  } catch {
    return Response.json({ error: 'Dersler okunamadı, birazdan yeniden dene' }, { status: 500 });
  }
}
