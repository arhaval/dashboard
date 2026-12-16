/**
 * Team Page
 * Lists all team members (Server Component)
 * Admin: full access with CRUD | Others: read-only
 */

import { redirect } from 'next/navigation';
import { PageShell } from '@/components/layout';
import { LinkTabs } from '@/components/ui/link-tabs';
import { TEAM_TABS } from '@/constants/hub-tabs';
import { userService } from '@/services';
import { tr } from '@/lib/i18n';
import { AddMemberButton } from './add-member-button';
import { TeamTable } from './team-table';
import { KpiCard } from '@/components/ui/kpi-card';

export default async function TeamPage() {
  const currentUser = await userService.getCurrentUser();

  if (!currentUser) {
    redirect('/login');
  }

  const isAdmin = currentUser.role === 'ADMIN';
  const users = await userService.getAll();

  return (
    <PageShell
      title={tr.team.title}
      description={tr.team.subtitle}
      actions={isAdmin ? <AddMemberButton /> : undefined}
      >
      {isAdmin && <LinkTabs items={TEAM_TABS} className="mb-6" />}
      {/* Stats Summary (Admin only) */}
      {isAdmin && (
        <div className="mb-6 grid grid-cols-2 gap-2 lg:grid-cols-4">
          <KpiCard label={tr.team.totalMembers} info="Panelde hesabı olan herkes" value={String(users.length)} />
          <KpiCard label={tr.team.active} info="Panele girebilen hesaplar" value={String(users.filter((u) => u.is_active).length)} />
          <KpiCard label={tr.team.inactive} info="Kapatılmış hesaplar" value={String(users.filter((u) => !u.is_active).length)} />
          <KpiCard label={tr.team.admins} info="Yönetici yetkisi olan hesaplar" value={String(users.filter((u) => u.role === 'ADMIN').length)} />
        </div>
      )}

      <TeamTable users={users} currentUserId={currentUser.id} isAdmin={isAdmin} />
    </PageShell>
  );
}
