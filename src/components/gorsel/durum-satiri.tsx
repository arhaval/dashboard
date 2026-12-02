/**
 * Adım içi yükleniyor / boş / hata satırı. Her adım bu üç durumdan birini gösterir
 * (CLAUDE.md: yükleniyor ve hata durumu zorunlu).
 */

import { AlertCircle, Inbox, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const IKON = { yukleniyor: Loader2, bos: Inbox, hata: AlertCircle } as const;

export function DurumSatiri({ tur, children }: { tur: keyof typeof IKON; children: React.ReactNode }) {
  const Ikon = IKON[tur];
  return (
    <p
      role={tur === 'hata' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-2 rounded-[var(--radius-sm)] bg-[var(--color-surface-sunken)] px-4 py-3 text-sm [overflow-wrap:anywhere]',
        tur === 'hata' ? 'text-[var(--color-error)]' : 'text-[var(--color-text-muted)]',
      )}
    >
      <Ikon className={cn('mt-0.5 h-4 w-4 shrink-0', tur === 'yukleniyor' && 'animate-spin')} />
      <span>{children}</span>
    </p>
  );
}
