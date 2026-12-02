/**
 * Seçilebilir maç kartı (adım 1, iki sekmede de). Kartın tamamı tek düğmedir.
 * Kilitli kart gri görünür, tıklanmaz; sebebi tek cümleyle altta yazar.
 */

import { Lock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface MacKartiProps {
  /** Üst satır: turnuva · aşama. */
  ust: string;
  /** Üst satırın sağı: "3 saat önce", "Bugün". */
  zaman: string;
  /** Orta satır: takımlar ve skor/saat. */
  children: React.ReactNode;
  secili: boolean;
  /** Kilitliyse sebebi (tek cümle). */
  kilit: string | null;
  /** Kilitli değilken alt satır (ör. "2 kontrol notu"). */
  not?: string;
  yukleniyor?: boolean;
  onSec: () => void;
}

export function MacKarti({ ust, zaman, children, secili, kilit, not, yukleniyor, onSec }: MacKartiProps) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={secili}
        disabled={Boolean(kilit) || yukleniyor}
        onClick={onSec}
        className={cn(
          'flex h-full w-full flex-col gap-3 rounded-[var(--radius-sm)] border p-4 text-left transition-colors',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]',
          secili
            ? 'border-[var(--color-accent)] bg-[var(--color-accent-muted)]'
            : 'border-[var(--color-border)] bg-[var(--color-surface-sunken)] hover:border-[var(--color-border-hover)]',
          kilit && 'cursor-not-allowed opacity-50 grayscale hover:border-[var(--color-border)]',
          yukleniyor && 'cursor-wait',
        )}
      >
        <span className="flex w-full items-center justify-between gap-2 text-xs text-[var(--color-text-muted)]">
          <span className="truncate">{ust || 'Turnuva bilgisi yok'}</span>
          <span className="shrink-0">{zaman}</span>
        </span>
        <span className="w-full">{children}</span>
        <span className="flex min-h-5 w-full items-center gap-2 text-xs">
          {kilit ? (
            <span className="flex items-start gap-1.5 text-[var(--color-text-muted)]"><Lock className="mt-0.5 h-3 w-3 shrink-0" />{kilit}</span>
          ) : secili ? (
            <Badge tone="accent" size="sm">{yukleniyor ? 'Hazırlanıyor…' : 'Seçili'}</Badge>
          ) : (
            <span className="text-[var(--color-text-muted)]">{yukleniyor ? 'Hazırlanıyor…' : not ?? 'Seçmek için tıkla'}</span>
          )}
        </span>
      </button>
    </li>
  );
}
