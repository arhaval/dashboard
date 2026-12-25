/** Yayındaki sürüm. Açık kalan uygulama kendi sürümüyle karşılaştırır (`app-health.tsx`). */

import { userService } from '@/services';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await userService.getCurrentUser();
  if (!user) return Response.json({ error: 'Yetkisiz' }, { status: 401 });
  return Response.json({ version: process.env.APP_VERSION });
}
