import { redirect } from 'next/navigation';
import { PageShell } from '@/components/layout';
import { userService } from '@/services';
import { userNoteService } from '@/services/user-note.service';
import { NotesView } from './notes-view';

export const dynamic = 'force-dynamic';

/**
 * Notlarım — kişisel defter.
 *
 * Günlük'ten ayrı: orası ortak ve finans rakamı taşıyor. Burada herkes
 * yalnız kendi notunu yazar; yönetici hepsini okuyabilir ama başkasının
 * notunu değiştiremez (sahiplik sunucuda sorgunun parçası).
 */
export default async function NotlarPage() {
  const user = await userService.getCurrentUser();
  if (!user) redirect('/login');

  const isAdmin = user.role === 'ADMIN';
  const notes = isAdmin
    ? await userNoteService.listAll()
    : await userNoteService.listOwn(user.id);

  return (
    <PageShell
      title="Notlarım"
      description={
        isAdmin
          ? 'Senin ve ekibin notları. Yalnız kendi notunu düzenleyebilirsin.'
          : 'Kendi notların. Yalnız sen ve yönetici görür.'
      }
    >
      <NotesView notes={notes} isAdmin={isAdmin} />
    </PageShell>
  );
}
