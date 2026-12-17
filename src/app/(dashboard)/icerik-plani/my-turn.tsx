'use client';

/**
 * "Sıra sende": panoyu açan kişinin şimdi teslim etmesi gereken kartlar
 * (seslendiren için metni hazır kartlar, kurgucu için kurgudaki kartlar).
 * Kural `myTurn` (src/lib/content-board.ts); satıra basınca kart açılır.
 */

import { Badge } from '@/components/ui/badge';
import { Panel, PanelHeader } from '@/components/ui/panel';
import { SHOOT_OPTIONS, formatLabel, myTurn, optionOf, speechDuration, type TurnKind } from '@/lib/content-board';
import type { BoardCard } from './content-queue.constants';

const KIND_TEXT: Record<TurnKind, string> = { VOICE: 'Seslendir', EDIT: 'Kurgula' };

interface MyTurnProps {
  cards: BoardCard[];
  userId: string;
  userRole: string;
  onOpen: (id: string) => void;
}

export function MyTurn({ cards, userId, userRole, onOpen }: MyTurnProps) {
  const turns = myTurn(cards, userId, userRole);
  if (turns.length === 0) return null;

  return (
    <Panel>
      <PanelHeader title="Sıra sende" count={turns.length} hint="Karta bas: metni oku, işini bitirince bağlantısını kartta teslim et." />
      <ul className="divide-y divide-[var(--color-border)]">
        {turns.map(({ card, kind }) => {
          const shoot = optionOf(SHOOT_OPTIONS, card.shoot_type);
          const format = formatLabel(card.content_type);
          return (
            <li key={card.id}>
              <button
                type="button"
                onClick={() => onOpen(card.id)}
                className="flex w-full flex-wrap items-center gap-2 px-4 py-3 text-left transition-colors hover:bg-[var(--color-bg-tertiary)]"
              >
                <Badge size="sm" tone={kind === 'VOICE' ? 'warning' : 'success'}>{KIND_TEXT[kind]}</Badge>
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-[var(--color-text-primary)]">{card.title}</span>
                {shoot && <Badge size="sm" tone={shoot.tone}>{shoot.label}</Badge>}
                {format && <Badge size="sm">{format}</Badge>}
                {kind === 'VOICE' && card.words > 0 && (
                  <span className="text-xs tabular-nums text-[var(--color-text-muted)]">
                    {card.words} kelime · ~{speechDuration(card.words)}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
