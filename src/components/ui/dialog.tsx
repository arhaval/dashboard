'use client';

/**
 * Dialog: denetimli pencere. Telefonda ekranın altından açılan sayfa (bottom sheet), geniş ekranda ortada
 * kart. Esc, arka plana dokunuş ve telefonun geri hareketi kapatır; açıkken sayfa kaymaz; odak pencereye geçer.
 *
 *   <Dialog open={acik} onClose={() => setAcik(false)} title="3 görsel hazır" description="…">
 *     …
 *   </Dialog>
 *
 * Üst güvenli alanın (saat, çentik) altına girmez; klavye açılınca görünen alana sığar.
 * Sayfanın içine değil body'ye çizilir (`LayerPortal`): kayan alanda iOS pencereyi kesiyordu.
 * Gölge yok (tema kuralı): kenar ve zemin tonuyla ayrışır. Uzun içerik pencere içinde kayar.
 */

import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { useBackClose } from '@/hooks/use-back-close';
import { LayerPortal, useMounted } from '@/components/ui/layer-portal';
import { cn } from '@/lib/utils';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  /** Gövdeyle birlikte kaymayan alt çubuk: ana eylem her zaman görünür. */
  footer?: React.ReactNode;
  className?: string;
}

export function Dialog({ open, onClose, title, description, children, footer, className }: DialogProps) {
  const baslikId = useId();
  const mounted = useMounted();
  useBackClose(open, onClose);
  const kutu = useRef<HTMLDivElement>(null);
  // Son kapatma işlevi: her çizimde yenisi gelse de odak yeniden taşınmasın (yazarken imleç kaçardı).
  const kapat = useRef(onClose);
  useEffect(() => { kapat.current = onClose; });

  useEffect(() => {
    if (!open || !mounted) return;
    const tus = (e: KeyboardEvent) => { if (e.key === 'Escape') kapat.current(); };
    document.addEventListener('keydown', tus);
    const onceki = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Odak: içerikte data-autofocus işaretli öğe (ana eylem), yoksa pencerenin kendisi.
    (kutu.current?.querySelector<HTMLElement>('[data-autofocus]') ?? kutu.current)?.focus();
    return () => { document.removeEventListener('keydown', tus); document.body.style.overflow = onceki; };
  }, [open, mounted]);

  if (!open) return null;
  return (
    <LayerPortal>
    <div className="dialog-root fixed inset-0 z-50 flex items-end justify-center pt-[max(12px,env(safe-area-inset-top))] sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={onClose} aria-hidden />
      <div
        ref={kutu}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={baslikId}
        className={cn(
          'relative z-10 flex outline-none max-h-full w-full flex-col overflow-hidden border border-[var(--color-border)] bg-[var(--color-bg-secondary)] bg-[image:var(--surface-card)]',
          'rounded-t-[var(--radius-lg)] sm:max-w-lg sm:rounded-[var(--radius-lg)]',
          className,
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3">
          <div className="min-w-0">
            <h2 id={baslikId} className="text-[17px] font-medium text-[var(--color-text-primary)]">{title}</h2>
            {description && <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            title="Kapat"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] text-[var(--color-text-muted)] hover:bg-[var(--color-bg-tertiary)] hover:text-[var(--color-text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {/* Gövde kayar; alt çubuk kaymaz. Ana eylem metnin sonunda kalınca
            uzun içerikte düğmeyi bulmak için sonuna kadar kaydırmak
            gerekiyordu. */}
        <div
          className={cn(
            'overflow-y-auto overscroll-contain px-4 py-4',
            footer ? 'pb-4' : 'pb-[max(16px,env(safe-area-inset-bottom))]'
          )}
        >
          {children}
        </div>
        {footer && (
          <div className="shrink-0 border-t border-[var(--color-border)] px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </div>
    </div>
    </LayerPortal>
  );
}
