import { redirect } from 'next/navigation';
import { PageShell } from '@/components/layout';
import { LinkTabs } from '@/components/ui/link-tabs';
import { TEAM_TABS } from '@/constants/hub-tabs';
import { userService } from '@/services';
import { permissionService } from '@/services/permission.service';
import { PermissionsMatrix } from './permissions-matrix';

export const dynamic = 'force-dynamic';

export default async function YetkilerPage() {
  const user = await userService.getCurrentUser();
  if (!user) redirect('/login');
  if (user.role !== 'ADMIN') redirect('/');

  const matrix = await permissionService.getMatrix();

  return (
    <PageShell
      title="Roller & Yetkiler"
      description="Her rolün hangi sayfalara erişebileceğini buradan aç/kapa. Yönetici her zaman tam erişime sahiptir ve değiştirilemez."
    >
      <LinkTabs items={TEAM_TABS} className="mb-6" />
      <PermissionsMatrix matrix={matrix} />
    </PageShell>
  );
}
