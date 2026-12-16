'use client';

/** Kart detayı penceresi: kartı sunucudan yükler, yükleniyor/hata durumlarını gösterir. */

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { contentNo, stageLabel, type ContentStage } from '@/lib/content-board';
import { ContentDetailBody } from './content-detail-body';
import { loadContent, type ContentDetail as Detail } from './queue-actions';
import type { ContentQueueItem, Person, PublicationInput } from './content-queue.constants';

export interface ContentDetailProps {
  id: string;
  people: Person[];
  userId: string;
  userRole: string;
  canEdit: boolean;
  onClose: () => void;
  /** Taşıma reddedildiyse sebebi; pencerenin içinde görünür. */
  notice: React.ReactNode;
  /** Taşımayı çalışma alanı yapar; true dönerse kart yerinde yenilenir. */
  onMove: (card: ContentQueueItem, target: ContentStage) => Promise<boolean>;
  onEditPublications: (card: ContentQueueItem, publications: PublicationInput[]) => void;
}

export function ContentDetail(props: ContentDetailProps) {
  const { id, onClose } = props;
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Her yüklemede artar: metin alanları sunucudaki değerle yeniden kurulur. */
  const [revision, setRevision] = useState(0);

  const load = useCallback(async () => {
    const res = await loadContent(id).catch(() => ({ error: 'Bağlantı kurulamadı' }) as const);
    if (res.error !== undefined) { setError(res.error); return; }
    setError(null);
    setDetail(res);
    setRevision((r) => r + 1);
  }, [id]);

  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  const card = detail?.card;
  return (
    <Dialog open onClose={onClose} className="h-[94dvh] max-h-[94dvh] sm:h-auto sm:max-h-[92dvh] sm:max-w-5xl"
      title={card ? `${contentNo(card.content_no)} · ${stageLabel(card.stage)}` : 'İçerik'}>
      {props.notice && <div className="mb-4">{props.notice}</div>}
      {error && (
        <div className="py-10 text-center">
          <p role="alert" className="mb-3 text-sm text-[var(--color-error)]">{error}</p>
          <Button variant="outline" size="sm" onClick={() => void load()}>Yeniden dene</Button>
        </div>
      )}
      {!detail && !error && <p role="status" className="py-16 text-center text-sm text-[var(--color-text-muted)]">Yükleniyor…</p>}
      {detail && !error && (
        <ContentDetailBody key={revision} {...props} detail={detail} onReload={() => void load()}
          onCard={(patch) => setDetail((prev) => prev && { ...prev, card: { ...prev.card, ...patch } })} />
      )}
    </Dialog>
  );
}
