/**
 * Team Member Profile Page
 * Admin: tüm üyelerin profilini görebilir
 * Üye: sadece kendi profilini görebilir
 */

import { redirect, notFound } from 'next/navigation';
import { PageShell } from '@/components/layout';
import { Avatar } from '@/components/ui/avatar';
import { SectionHeader } from '@/components/ui/section';
import { formatDate } from '@/lib/utils';
import { userService, financeService, workItemService } from '@/services';
import { contentQueueService } from '@/services/content-queue.service';
import { ideaService } from '@/services/idea.service';
import { tr } from '@/lib/i18n';
import { InstallCard } from '@/components/notifications/install-card';
import { MemberProfileCard } from './member-profile-card';
import { MemberTransactions } from './member-transactions';
import { MemberWork } from './member-work';
import { MemberAssignedContent } from './member-assigned-content';
import { MemberIdeaStats } from './member-idea-stats';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function TeamMemberProfilePage({ params }: PageProps) {
  const { id } = await params;

  const currentUser = await userService.getCurrentUser();
  if (!currentUser) redirect('/login');

  const isAdmin = currentUser.role === 'ADMIN';
  const isOwnProfile = currentUser.id === id;

  if (!isAdmin && !isOwnProfile) {
    redirect('/');
  }

  const member = await userService.getById(id);
  if (!member) notFound();

  // Members see their OWN work items on their profile; financial transactions
  // stay admin-only.
  const canSeeWork = isAdmin || isOwnProfile;
  const [transactions, stats, workItems, assignedContent, ideaStats] = await Promise.all([
    isAdmin ? financeService.getByUserId(id) : Promise.resolve([]),
    isAdmin
      ? financeService.getUserStats(id)
      : Promise.resolve({ totalIncome: 0, totalExpenses: 0, netBalance: 0, transactionCount: 0 }),
    canSeeWork ? workItemService.getAll({ user_id: id }) : Promise.resolve([]),
    // Sesi/kurgusu ondan beklenen ya da sorumlusu olduğu içerikler.
    canSeeWork ? contentQueueService.getAssignedForUser(id, member.role) : Promise.resolve([]),
    // Ideas this member contributed that became content, with their real numbers.
    canSeeWork ? ideaService.getAuthorOutcomes(id) : Promise.resolve([]),
  ]);

  // Üretimde görevi olan roller boş listeyi de görür ("sana düşen içerik yok").
  const showAssignedContent = canSeeWork && (assignedContent.length > 0 || ['PUBLISHER', 'YOUTUBER', 'VOICE', 'EDITOR'].includes(member.role));

  return (
    <PageShell
      back={{ href: isAdmin ? '/team' : '/' }}
      leading={<Avatar src={member.avatar_url} name={member.full_name} />}
      title={member.full_name}
      description={`${tr.roles[member.role as keyof typeof tr.roles] ?? member.role} · ${tr.team.joined.toLocaleLowerCase('tr-TR')} ${formatDate(member.created_at)}`}
      status={member.is_active ? { label: tr.team.active, tone: 'success' } : { label: tr.team.inactive, tone: 'error' }}
    >
      <MemberProfileCard member={member} stats={stats} />

      {/* Install the PWA — own profile only; hides itself once installed. */}
      {isOwnProfile && <InstallCard />}

      {showAssignedContent && (
        <div className="mt-6">
          <SectionHeader title="Sana Düşen İçerikler" />
          <MemberAssignedContent items={assignedContent} />
        </div>
      )}

      {canSeeWork && ideaStats.length > 0 && (
        <div className="mt-6">
          <SectionHeader title="Fikirlerinin Getirisi" />
          <MemberIdeaStats stats={ideaStats} />
        </div>
      )}

      {canSeeWork && (
        <div className="mt-6">
          <SectionHeader title="İş Takibi" />
          <MemberWork workItems={workItems} />
        </div>
      )}

      {isAdmin && (
        <div className="mt-6">
          <SectionHeader title="Son İşlemler" />
          <MemberTransactions transactions={transactions} />
        </div>
      )}
    </PageShell>
  );
}
