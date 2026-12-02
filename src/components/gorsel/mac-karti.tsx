/**
 * Seçilebilir maç satırı (iki sekmede de). Panel içinde `divide-y` listenin bir satırı; satırın tamamı
 * tek düğmedir. Ana Sayfa satırlarının dili: solda logolar, ortada başlık + soluk alt satır, sağda durum.
 * Kilitli satır soluk görünür, tıklanmaz; sebebi alt satırda tek cümle.
 */

import { ChevronRight, Loader2, Lock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface MacKartiProps {
  /** Solda iki logo. */
  logolar: React.ReactNode;
  /** Başlık satırı: "Aurora Gaming 0-2 1win". */
  baslik: React.ReactNode;
  /** Alt satır: turnuva · aşama. */
  ust: string;
  /** Alt satırın sonu: "3 saat önce", "Bugün". */
  zaman: string;
  secili: boolean;
  /** Kilitliyse sebebi (tek cümle). */
  kilit: string | null;
  /** Kilitli değilken alt satıra eklenen kısa not (ör. "2 kontrol notu"). */
  not?: string;
  yukleniyor?: boolean;
  onSec: () => void;
}

export function MacKarti({ logolar, baslik, ust, zaman, secili, kilit, not, yukleniyor, onSec }: MacKartiProps) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={secili}
        disabled={Boolean(kilit) || yukleniyor}
        onClick={onSec}
        className={cn(
          'flex w-full items-center gap-3 px-4 py-3 text-left transition-colors',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-accent)]',
          secili ? 'bg-[var(--color-accent-muted)] shadow-[inset_2px_0_0_var(--color-accent)]' : 'hover:bg-[var(--color-surface-sunken)]',
          kilit && 'cursor-not-allowed opacity-50 hover:bg-transparent',
          yukleniyor && 'cursor-wait',
        )}
      >
        <span className={cn('flex shrink-0 items-center gap-1', kilit && 'grayscale')}>{logolar}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm text-[var(--color-text-primary)]">{baslik}</span>
          <span className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-[var(--color-text-muted)]">
            {kilit && <Lock className="h-3 w-3 shrink-0" />}
            <span className="truncate">{kilit ?? [ust || 'Turnuva bilgisi yok', zaman, not].filter(Boolean).join(' · ')}</span>
          </span>
        </span>
        {yukleniyor ? (
          <Loader2 aria-label="Hazırlanıyor" className="h-4 w-4 shrink-0 animate-spin text-[var(--color-text-muted)]" />
        ) : secili ? (
          <Badge tone="accent" size="sm">Seçili</Badge>
        ) : (
          !kilit && <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-[var(--color-text-muted)]" />
        )}
      </button>
    </li>
  );
}
