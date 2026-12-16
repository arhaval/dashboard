/** Kart ve listedeki küçük etiketler: format, çekim türü, güncellik, öncelik, ses durumu. */

import { Badge } from '@/components/ui/badge';
import {
  PRIORITY_OPTIONS, SHOOT_OPTIONS, TIMELINESS_OPTIONS, formatLabel, optionOf, stageMeta, voicePending,
  type ContentStage,
} from '@/lib/content-board';
import type { BoardCard } from './content-queue.constants';

export function StageDot({ stage }: { stage: ContentStage }) {
  return <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: stageMeta(stage).color }} />;
}

/** "Normal" öncelik yazılmaz: her kartta duran etiket, Acil olanı görünmez kılar. */
export function ContentTags({ card }: { card: BoardCard }) {
  const format = formatLabel(card.content_type);
  const shoot = optionOf(SHOOT_OPTIONS, card.shoot_type);
  const time = optionOf(TIMELINESS_OPTIONS, card.timeliness);
  const priority = card.priority === 'NORMAL' ? null : optionOf(PRIORITY_OPTIONS, card.priority);
  return (
    <span className="flex flex-wrap items-center gap-1">
      {priority && <Badge size="sm" tone={priority.tone}>{priority.label}</Badge>}
      {shoot && <Badge size="sm" tone={shoot.tone}>{shoot.label}</Badge>}
      {format && <Badge size="sm">{format}</Badge>}
      {time && <Badge size="sm" tone={time.tone}>{time.label}</Badge>}
      {voicePending(card) && <Badge size="sm" tone="warning">Ses bekleniyor</Badge>}
    </span>
  );
}
