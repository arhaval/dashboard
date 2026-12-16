'use client';

/**
 * Pano: 7 aşama. Geniş ekranda sütunlar ve sürükle-bırak; telefonda aşama
 * sekmeleri + kartın altındaki "Taşı" menüsü (yedi sütun telefona sığmaz).
 * Klavyeyle taşımak için kart detayındaki "Aşama" seçimi kullanılır.
 */

import { useMemo, useState } from 'react';
import {
  DndContext, DragOverlay, MouseSensor, TouchSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { cn } from '@/lib/utils';
import { STAGES, checkMove, compareCards, type ContentStage } from '@/lib/content-board';
import { ContentCard } from './content-card';
import { StageDot } from './content-tags';
import { QuickAdd } from './quick-add';
import type { BoardCard } from './content-queue.constants';

interface ContentBoardProps {
  cards: BoardCard[];
  nameOf: (id: string | null) => string | null;
  today: string;
  canEdit: boolean;
  onOpen: (id: string) => void;
  onMove: (card: BoardCard, target: ContentStage) => void;
  /** Yayınlandı sütununun altındaki arşiv bağlantısı. */
  archiveLink: React.ReactNode;
}

function DraggableCard({ card, disabled, children }: { card: BoardCard; disabled: boolean; children: React.ReactNode }) {
  const { listeners, setNodeRef, isDragging } = useDraggable({ id: card.id, disabled });
  return <div ref={setNodeRef} {...listeners} className={cn(!disabled && 'cursor-grab', isDragging && 'opacity-30')}>{children}</div>;
}

function Column({ stage, dragged, children }: { stage: ContentStage; dragged: BoardCard | null; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  const blocked = dragged ? checkMove(dragged, stage).kind === 'BLOCKED' : false;
  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex min-h-40 flex-1 flex-col gap-2 overflow-y-auto rounded-b-[var(--radius-lg)] p-2 transition-colors',
        isOver && !blocked && 'bg-[var(--color-accent-muted)]',
        isOver && blocked && 'bg-[var(--color-error-muted)]',
        dragged && blocked && 'opacity-50',
      )}
    >
      {children}
    </div>
  );
}

export function ContentBoard({ cards, nameOf, today, canEdit, onOpen, onMove, archiveLink }: ContentBoardProps) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [mobileStage, setMobileStage] = useState<ContentStage>('FIKIR');
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
  );
  const columns = useMemo(
    () => STAGES.map((s) => ({ ...s, cards: cards.filter((c) => c.stage === s.key).sort(compareCards) })),
    [cards],
  );
  const dragged = cards.find((c) => c.id === draggedId) ?? null;

  function onDragEnd({ active, over }: DragEndEvent) {
    setDraggedId(null);
    const card = cards.find((c) => c.id === active.id);
    if (card && over && over.id !== card.stage) onMove(card, over.id as ContentStage);
  }

  const cardProps = (card: BoardCard) => ({ card, today, ownerName: nameOf(card.owner_id), onOpen: () => onOpen(card.id) });
  const emptyText = (stage: ContentStage) => (stage === 'YAYINLANDI' ? 'Son 14 günde yayın yok' : 'Kart yok');
  const mobile = columns.find((c) => c.key === mobileStage) ?? columns[0];

  return (
    <>
      <div className="hidden lg:block">
        <DndContext sensors={sensors} collisionDetection={pointerWithin}
          onDragStart={({ active }) => setDraggedId(String(active.id))} onDragEnd={onDragEnd} onDragCancel={() => setDraggedId(null)}>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {columns.map((col) => (
              <section key={col.key} aria-label={col.label}
                className="flex max-h-[calc(100dvh-260px)] min-h-72 min-w-[216px] flex-1 basis-0 flex-col rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-sunken)]">
                <header className="flex items-center gap-2 border-b border-[var(--color-border)] px-3 py-2.5">
                  <StageDot stage={col.key} />
                  <h2 className="truncate text-[13px] font-semibold text-[var(--color-text-primary)]">{col.label}</h2>
                  <span className="ml-auto font-mono text-xs tabular-nums text-[var(--color-text-muted)]">{col.cards.length}</span>
                </header>
                <Column stage={col.key} dragged={dragged}>
                  {col.key === 'FIKIR' && canEdit && <QuickAdd />}
                  {col.cards.map((card) => (
                    <DraggableCard key={card.id} card={card} disabled={!canEdit || card.stage === 'YAYINLANDI'}>
                      <ContentCard {...cardProps(card)} />
                    </DraggableCard>
                  ))}
                  {col.cards.length === 0 && <p className="px-1 py-3 text-center text-xs text-[var(--color-text-muted)]">{emptyText(col.key)}</p>}
                  {col.key === 'YAYINLANDI' && archiveLink}
                </Column>
              </section>
            ))}
          </div>
          <DragOverlay dropAnimation={null}>
            {dragged && <ContentCard {...cardProps(dragged)} className="cursor-grabbing border-[var(--color-accent)]" />}
          </DragOverlay>
        </DndContext>
      </div>

      <div className="space-y-3 lg:hidden">
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6" role="group" aria-label="Aşamalar">
          {columns.map((col) => (
            <button key={col.key} type="button" aria-pressed={col.key === mobile.key} onClick={() => setMobileStage(col.key)}
              className={cn('flex h-9 shrink-0 items-center gap-2 rounded-[var(--radius-md)] border px-3 text-xs transition-colors',
                col.key === mobile.key
                  ? 'border-[var(--color-border-hover)] bg-[var(--color-bg-tertiary)] font-medium text-[var(--color-text-primary)]'
                  : 'border-[var(--color-border)] text-[var(--color-text-muted)]')}>
              <StageDot stage={col.key} /> {col.label}
              <span className="font-mono tabular-nums">{col.cards.length}</span>
            </button>
          ))}
        </div>
        {mobile.key === 'FIKIR' && canEdit && <QuickAdd />}
        {mobile.cards.map((card) => (
          <ContentCard key={card.id} {...cardProps(card)} onMove={canEdit ? (target) => onMove(card, target) : undefined} />
        ))}
        {mobile.cards.length === 0 && <p className="py-8 text-center text-sm text-[var(--color-text-muted)]">{emptyText(mobile.key)}</p>}
        {mobile.key === 'YAYINLANDI' && archiveLink}
      </div>
    </>
  );
}
