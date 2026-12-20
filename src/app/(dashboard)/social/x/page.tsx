/**
 * X MASASI — "X'te bugün ne oldu, ne tutuyor, ne haber var?"
 *
 * Özet ekranıdır, tweet listesi yoktur (kullanıcı kararı 2026-12-20).
 * Haftalık/aylık platform toplamları BURADA DEĞİL: onlar Genel Bakış ve
 * Analiz sekmelerinde, social_weekly_metrics / social_monthly_metrics'ten
 * geliyor. Burası tweet bazındaki x_posts'tan hesaplanıyor; aynı sayıyı iki
 * ekranda tekrar göstermiyoruz.
 */

import { redirect } from 'next/navigation';
import { userService } from '@/services';
import { xDeskService } from '@/services/x-desk.service';
import { XDeskViewPanel } from './x-desk-view';

export const dynamic = 'force-dynamic';

export default async function XDeskPage({
  searchParams,
}: {
  searchParams: Promise<{ haber?: string; acik?: string }>;
}) {
  const currentUser = await userService.getCurrentUser();
  if (!currentUser) redirect('/login');

  const { haber, acik } = await searchParams;
  const filter =
    haber === 'take' || haber === 'skip' || haber === 'old' ? haber : 'pending';

  const view = await xDeskService.getView(new Date(), filter, acik ?? null);
  return (
    <XDeskViewPanel
      view={view}
      isAdmin={currentUser.role === 'ADMIN'}
      filter={filter}
    />
  );
}
