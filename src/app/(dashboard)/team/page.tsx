/**
 * Team Page
 * Lists all team members (Server Component)
 * Admin: full access with CRUD | Others: read-only
 */

import { Users as PageIcon } from 'lucide-react';
import { redirect } from 'next/navigation';
import { PageShell } from '@/components/layout';
import { userService } from '@/services';
import { tr } from '@/lib/i18n';
import { AddMemberButton } from './add-member-button';
import { TeamTable } from './team-table';
import { ShieldCheck, UserCheck, Users, UserX } from 'lucide-react';
import { StatCard } from '@/components/ui/stat-card';

export default async function TeamPage() {
  const currentUser = await userService.getCurrentUser();

  if (!currentUser) {
    redirect('/login');
  }

  const isAdmin = currentUser.role === 'ADMIN';
  const users = await userService.getAll();

  return (
    <PageShell icon={PageIcon}
      title={tr.team.title}
      description={tr.team.subtitle}
      actions={isAdmin ? <AddMemberButton /> : undefined}
      >
      {/* Stats Summary (Admin only) */}
      {isAdmin && (
        <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard title={tr.team.totalMembers} value={String(users.length)} icon={Users} />
          <StatCard title={tr.team.active} value={String(users.filter((u) => u.is_active).length)} icon={UserCheck} />
          <StatCard title={tr.team.inactive} value={String(users.filter((u) => !u.is_active).length)} icon={UserX} />
          <StatCard title={tr.team.admins} value={String(users.filter((u) => u.role === 'ADMIN').length)} icon={ShieldCheck} />
        </div>
      )}

      <TeamTable users={users} currentUserId={currentUser.id} isAdmin={isAdmin} />
    </PageShell>
  );
}
