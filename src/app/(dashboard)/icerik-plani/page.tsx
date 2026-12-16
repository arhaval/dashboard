import { ClipboardList as PageIcon } from 'lucide-react';
import { redirect } from 'next/navigation';
import { PageShell } from '@/components/layout';
import { Pager } from '@/components/ui/pager';
import { userService } from '@/services';
import { ARCHIVE_PAGE_SIZE, contentQueueService } from '@/services/content-queue.service';
import { parsePage } from '@/lib/paginate';
import { todayTR } from '@/lib/utils/dates';
import { ArchiveSearch } from './archive-search';
import { ContentWorkspace } from './content-workspace';
import { isContentEditor } from './content-queue.constants';

export const dynamic = 'force-dynamic';

type SearchParams = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

/**
 * İçerik Takip: pano, liste ve arşiv. Sayfaya giriş rol → sayfa matrisinden
 * denetlenir. Admin/Yayıncı/Youtuber düzenler; seslendiren ve kurgucu kendi
 * işini kartın içinden teslim eder, diğerleri yalnız görür.
 */
export default async function IcerikPlaniPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [user, params] = await Promise.all([userService.getCurrentUser(), searchParams]);
  if (!user) redirect('/login');
  const canEdit = isContentEditor(user.role);
  const isArchive = first(params.gorunum) === 'arsiv';
  const page = parsePage(params.sayfa);
  const search = first(params.ara);
  const kind = first(params.tur);
  const format = first(params.format);

  const [people, board] = await Promise.all([userService.getActivePeople(), contentQueueService.getBoard()]);
  const shell = {
    icon: PageIcon, title: 'İçerik Takip',
    description: canEdit ? 'Fikirden yayına kadar bütün içerikler' : 'Sana düşen işi karttan teslim et',
  };

  if (board.missingSchema) {
    return (
      <PageShell {...shell}>
        <p className="rounded-[var(--radius-lg)] border border-[var(--color-warning)] bg-[var(--color-warning-muted)] px-4 py-3 text-sm text-[var(--color-text-primary)]">
          İçerik panosunun veritabanı güncellemesi bekleniyor: <code className="font-mono">20261217_content_board.sql</code>
        </p>
      </PageShell>
    );
  }

  const archive = isArchive ? await contentQueueService.getArchive({ page, search, kind, format }) : null;
  const total = archive?.total ?? 0;
  const from = (page - 1) * ARCHIVE_PAGE_SIZE;

  return (
    <PageShell {...shell}>
      <ContentWorkspace
        cards={archive?.cards ?? board.cards}
        publishedTotal={board.publishedTotal}
        people={people}
        userId={user.id}
        userRole={user.role}
        canEdit={canEdit}
        today={todayTR()}
        archive={archive ? {
          search: <ArchiveSearch search={search} kind={kind} format={format} />,
          pager: <Pager basePath="/icerik-plani" params={params} label="içerik"
            paged={{ rows: archive.cards, page, totalPages: Math.max(1, Math.ceil(total / ARCHIVE_PAGE_SIZE)), total, from: from + 1, to: from + archive.cards.length }} />,
        } : undefined}
      />
    </PageShell>
  );
}
