/**
 * Ödenecekler sekmesi (sunucu): kişi seçimi + o kişinin ödenmemiş işleri.
 * Varsayılan kişi alacağı en çok olandır.
 */

import { CheckCircle2, TriangleAlert } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterLink } from '@/components/ui/filter-chip';
import { KpiCard } from '@/components/ui/kpi-card';
import { shortDate } from '@/components/dashboard/utils';
import { groupPayables } from '@/lib/payables';
import { isExternalWork, workItemTitle } from '@/lib/work-summary';
import { formatCurrency, getWorkTypeLabel } from '@/lib/utils';
import { paymentService, workItemService } from '@/services';
import type { WorkItem } from '@/types';
import { PayablesBoard } from './payables-board';
import type { PayableLine } from './payable-row';

const toLine = (i: WorkItem): PayableLine => ({
  id: i.id,
  title: workItemTitle(i),
  detail: [getWorkTypeLabel(i.work_type), shortDate(i.work_date), i.map_count ? `${i.map_count} harita` : null, isExternalWork(i) ? i.client?.name : null]
    .filter(Boolean).join(' · '),
  cost: i.cost === null ? null : Number(i.cost),
  draft: i.status === 'DRAFT',
});

export async function PayablesView({ adminId, userId }: { adminId: string; userId?: string }) {
  const [drafts, approved] = await Promise.all([
    workItemService.getAll({ status: 'DRAFT' }),
    workItemService.getAll({ status: 'APPROVED' }),
  ]);
  // Taslak ödemeye bağlanamaz; yalnız onaylılar sorulur.
  const linkedIds = await paymentService.getLinkedWorkItemIds(approved.map((i) => i.id));
  if (linkedIds === null) {
    return (
      <div className="surface-card">
        <EmptyState icon={TriangleAlert} title="Ödeme kayıtları okunamadı" text="Çift ödeme olmasın diye liste gösterilmiyor. Sayfayı yenile." />
      </div>
    );
  }

  const groups = groupPayables([...drafts, ...approved], { adminId, linkedIds });
  if (groups.length === 0) {
    return (
      <div className="surface-card">
        <EmptyState icon={CheckCircle2} title="Ödenecek iş yok" text="Ekip yeni iş girdiğinde burada kişi kişi görünür." />
      </div>
    );
  }

  const current = groups.find((g) => g.userId === userId) ?? groups[0];
  const count = groups.reduce((s, g) => s + g.items.length, 0);
  const unpriced = groups.reduce((s, g) => s + g.unpriced, 0);

  return (
    <>
      <div className="mb-6 grid grid-cols-2 gap-2 max-md:[&>:last-child]:col-span-2 md:grid-cols-3">
        <KpiCard label="Ödenecek" info="Ücreti belli, ödenmemiş bütün işlerin toplamı" value={formatCurrency(groups.reduce((s, g) => s + g.total, 0))} hint={`${groups.length} kişi`} />
        <KpiCard label="Bekleyen iş" info="Onaylanmamış ya da ödenmemiş işler" value={String(count)} hint="Onay ya da ödeme" />
        <KpiCard label="Ücreti eksik" info="Tutar yazılmadan onaylanamayan işler" value={String(unpriced)} hint={unpriced ? 'Toplama dahil değil' : 'Eksik yok'} />
      </div>

      <div className="mb-3 flex flex-wrap gap-2">
        {groups.map((g) => (
          <FilterLink key={g.userId} href={`/payments?user_id=${g.userId}`} active={g.userId === current.userId} count={g.items.length}>
            {g.name}
          </FilterLink>
        ))}
      </div>
      <PayablesBoard userId={current.userId} name={current.name} lines={current.items.map(toLine)} />
    </>
  );
}
