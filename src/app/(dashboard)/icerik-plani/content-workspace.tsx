'use client';

/**
 * İçerik sayfasının istemci tarafı: pano / liste / arşiv geçişi, filtreler ve
 * pencereler. Filtreler adres çubuğunda durur (paylaşılabilir, yenileyince
 * kaybolmaz). Taşınan kart hemen yer değiştirir; sunucu reddederse geri döner.
 */

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Archive, CalendarDays, Clapperboard, Columns3, List, Plus, X } from 'lucide-react';
import { Button, buttonClass } from '@/components/ui/button';
import { Pager } from '@/components/ui/pager';
import { SegmentedControl } from '@/components/ui/tabs';
import {
  EMPTY_FILTERS, checkMove, compareCards, matchesFilters, stageIndex, textPool, type ContentFilters, type ContentStage,
} from '@/lib/content-board';
import { paginate, parsePage } from '@/lib/paginate';
import { ContentBoard } from './content-board';
import { ContentDetail } from './content-detail';
import { ContentFilterBar } from './content-filters';
import { ContentTable } from './content-table';
import { KindDialog } from './kind-dialog';
import { NewContentDialog } from './new-content-dialog';
import { PlanShootsDialog } from './plan-shoots-dialog';
import { PublishDialog } from './publish-dialog';
import { ShootDateDialog } from './shoot-date-dialog';
import { MyTurn } from './my-turn';
import { ContentCalendar } from './content-calendar';
import { TextPoolBar } from './text-pool-bar';
import { moveContent } from './queue-actions';
import type { BoardCard, ContentQueueItem, Person, PublicationInput } from './content-queue.constants';
import { PageAction } from '@/components/layout/page-action';

interface WorkspaceProps {
  cards: BoardCard[];
  publishedTotal: number;
  people: Person[];
  userId: string;
  userRole: string;
  canEdit: boolean;
  today: string;
  /** Arşiv görünümünde sunucunun hazırladığı arama ve sayfa denetimleri. */
  archive?: { search: React.ReactNode; pager: React.ReactNode };
}

type DialogState =
  | { kind: 'NEW' }
  | { kind: 'PLAN_SHOOTS' }
  | { kind: 'KIND'; card: BoardCard; target: ContentStage }
  | { kind: 'SHOOT'; card: BoardCard }
  | { kind: 'PUBLISH'; card: BoardCard | ContentQueueItem; existing?: PublicationInput[] }
  | null;

const ARCHIVE_HREF = '/icerik-plani?gorunum=arsiv';

export function ContentWorkspace({ cards, publishedTotal, people, userId, userRole, canEdit, today, archive }: WorkspaceProps) {
  const router = useRouter();
  const params = useSearchParams();
  const [dialog, setDialog] = useState<DialogState>(null);
  const [notice, setNotice] = useState<string | null>(null);
  /** Sunucu cevabı beklenen taşımalar: kart kimliği → hedef + o anki sürüm. */
  const [moving, setMoving] = useState<Record<string, { stage: ContentStage; since: string }>>({});

  /** Açık kart adreste durur (?kart=…): ana sayfadan, bildirimden ve paylaşılan bağlantıdan doğrudan açılır. */
  const detailId = params.get('kart');

  const asked = params.get('gorunum');
  const view = archive ? 'arsiv' : asked === 'liste' || asked === 'takvim' ? asked : 'pano';
  const filters = useMemo(
    () => Object.fromEntries(Object.keys(EMPTY_FILTERS).map((k) => [k, params.get(k) ?? ''])) as unknown as ContentFilters,
    [params],
  );
  const names = useMemo(() => new Map(people.map((p) => [p.id, p.name])), [people]);
  const nameOf = (id: string | null) => (id ? names.get(id) ?? null : null);

  // Geçici taşıma yalnızca kart sunucudan yeni hâliyle gelene kadar geçerlidir.
  const live = useMemo(() => cards.map((c) => {
    const m = moving[c.id];
    return m && m.since === c.updated_at ? { ...c, stage: m.stage } : c;
  }), [cards, moving]);
  const shown = useMemo(() => live.filter((c) => matchesFilters(c, filters)), [live, filters]);

  const writeQuery = useCallback((edit: (query: URLSearchParams) => void) => {
    const query = new URLSearchParams(window.location.search);
    edit(query);
    window.history.replaceState(null, '', query.size ? `?${query}` : window.location.pathname);
  }, []);
  const openCard = useCallback((id: string | null) => {
    setNotice(null);
    setDialog(null);
    writeQuery((query) => { if (id) query.set('kart', id); else query.delete('kart'); });
  }, [writeQuery]);
  const closeCard = useCallback(() => openCard(null), [openCard]);

  function setQuery(next: Partial<ContentFilters> & { gorunum?: string }) {
    writeQuery((query) => {
      query.delete('sayfa');
      for (const [k, v] of Object.entries(next)) { if (v) query.set(k, v); else query.delete(k); }
    });
  }

  /** Taşımayı dener; bilgi gerekiyorsa pencere açar. true: kart taşındı. */
  async function move(card: BoardCard, target: ContentStage): Promise<boolean> {
    const check = checkMove(card, target);
    setNotice(check.kind === 'BLOCKED' ? check.reason : null);
    if (check.kind === 'BLOCKED') return false;
    if (check.kind === 'ASK') {
      openCard(null);
      setDialog(check.what === 'KIND' ? { kind: 'KIND', card, target } : { kind: check.what === 'SHOOT_DATE' ? 'SHOOT' : 'PUBLISH', card });
      return false;
    }
    setMoving((prev) => ({ ...prev, [card.id]: { stage: target, since: card.updated_at } }));
    const res = await moveContent(card.id, target).catch(() => ({ error: 'Bağlantı yok, kart taşınamadı' }) as const);
    if (res.error === undefined) return true;
    setNotice(res.error);
    setMoving((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => id !== card.id)));
    return false;
  }

  const close = useCallback(() => setDialog(null), []);
  const sorted = [...shown].sort((a, b) => stageIndex(a.stage) - stageIndex(b.stage) || compareCards(a, b));
  const paged = paginate(sorted, parsePage(params.get('sayfa') ?? undefined));
  const table = { nameOf, today, canEdit, onOpen: openCard };
  const alert = notice && (
    <div role="alert" className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-transparent bg-[var(--color-warning-muted)] px-3 py-2 text-sm text-[var(--color-text-primary)]">
      {notice}
      <button type="button" onClick={() => setNotice(null)} aria-label="Uyarıyı kapat" title="Kapat"><X className="h-4 w-4" /></button>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl items={[
          { key: 'pano', label: 'Pano', icon: Columns3, active: view === 'pano', ...(archive ? { href: '/icerik-plani' } : { onClick: () => setQuery({ gorunum: '' }) }) },
          { key: 'liste', label: 'Liste', icon: List, active: view === 'liste', ...(archive ? { href: '/icerik-plani?gorunum=liste' } : { onClick: () => setQuery({ gorunum: 'liste' }) }) },
          { key: 'takvim', label: 'Takvim', icon: CalendarDays, active: view === 'takvim', ...(archive ? { href: '/icerik-plani?gorunum=takvim' } : { onClick: () => setQuery({ gorunum: 'takvim' }) }) },
          { key: 'arsiv', label: 'Arşiv', icon: Archive, active: view === 'arsiv', count: publishedTotal, href: ARCHIVE_HREF },
        ]} />
        {canEdit && (
          <PageAction>
            {!archive && <Button variant="secondary" onClick={() => setDialog({ kind: 'PLAN_SHOOTS' })}><Clapperboard className="h-4 w-4" /> Çekim planla</Button>}
            <Button onClick={() => setDialog({ kind: 'NEW' })}><Plus className="h-4 w-4" /> Yeni içerik</Button>
          </PageAction>
        )}
      </div>

      {!detailId && alert}

      {archive ? (
        <>
          {archive.search}
          <ContentTable {...table} cards={cards} archive emptyText="Bu aramayla eşleşen yayın yok." />
          {archive.pager}
        </>
      ) : view === 'takvim' ? (
        <>
          <MyTurn cards={live} userId={userId} userRole={userRole} onOpen={openCard} />
          <ContentCalendar cards={live} today={today} onOpen={openCard} />
        </>
      ) : (
        <>
          <MyTurn cards={live} userId={userId} userRole={userRole} onOpen={openCard} />
          <TextPoolBar pool={textPool(live)} onPick={(cekim) => setQuery({ ...EMPTY_FILTERS, asama: 'METIN_HAZIR', cekim, gorunum: 'liste' })} />
          <ContentFilterBar value={filters} onChange={setQuery} />
          {view === 'pano' ? (
            <ContentBoard cards={shown} nameOf={nameOf} today={today} canEdit={canEdit} onOpen={openCard} onMove={(c, t) => void move(c, t)}
              archiveLink={<Link href={ARCHIVE_HREF} className={buttonClass({ variant: 'secondary', size: 'sm' })}>Arşivde {publishedTotal} içerik</Link>} />
          ) : (
            <>
              <ContentTable {...table} cards={paged.rows} emptyText={cards.length ? 'Bu filtreyle eşleşen içerik yok.' : 'Henüz içerik yok. "Yeni içerik" ile ilk fikri ekle.'} />
              <Pager paged={paged} basePath="/icerik-plani" params={Object.fromEntries(params)} label="içerik" />
            </>
          )}
        </>
      )}

      {detailId && (
        <ContentDetail key={detailId} id={detailId} people={people} userId={userId} userRole={userRole} canEdit={canEdit} onClose={closeCard} notice={alert}
          onMove={(c, t) => move({ ...c, words: 0, has_body: Boolean(c.content_text?.trim()) }, t)}
          onEditPublications={(card, existing) => { openCard(null); setDialog({ kind: 'PUBLISH', card, existing }); }} />
      )}
      {dialog?.kind === 'NEW' && <NewContentDialog people={people} onClose={close} onCreated={openCard} />}
      {dialog?.kind === 'PLAN_SHOOTS' && <PlanShootsDialog cards={live} today={today} onClose={close} />}
      {dialog?.kind === 'KIND' && <KindDialog card={dialog.card} onClose={close} onSaved={(card) => { close(); void move(card, dialog.target); }} />}
      {dialog?.kind === 'SHOOT' && <ShootDateDialog card={dialog.card} today={today} onClose={close} />}
      {dialog?.kind === 'PUBLISH' && <PublishDialog card={dialog.card} existing={dialog.existing} nameOf={nameOf} onClose={close} onDone={() => { close(); router.refresh(); }} />}
    </div>
  );
}
