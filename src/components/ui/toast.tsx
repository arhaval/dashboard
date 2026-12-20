'use client';

/**
 * Anlık bildirim (toast).
 *
 * CLAUDE.md'deki bileşen tablosunda yoktu; panelde o yüzden hiç anlık bildirim
 * yoktu — bir şey olduğunda kullanıcı ancak sayfayı yenileyince görüyordu.
 *
 * Biçim panelin kuralları: surface-card, kenarsız rozet, gölge yok, renk
 * anlam taşır (mavi = otomatik/bilgi). Sayfanın üstünü kapatmaz: sağ altta
 * durur, telefonda alt sekme çubuğunun üstünde.
 */

import * as React from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ToastItem {
  id: string;
  title: string;
  /** Başlığın altında tek satır. */
  body?: string;
  /** Bastığında gidilecek yer. */
  href?: string;
  tone?: 'info' | 'success' | 'warning';
}

const TONE_BAR: Record<NonNullable<ToastItem['tone']>, string> = {
  info: 'bg-[var(--color-info)]',
  success: 'bg-[var(--color-success)]',
  warning: 'bg-[var(--color-warning)]',
};

/**
 * Bildirim yığını. Kendi kendine kapanmaz: haber kaçırılmasın diye kullanıcı
 * kapatana ya da üstüne basana kadar durur. En fazla üç tane gösterilir —
 * fazlası ekranı kaplıyor ve hiçbiri okunmuyor.
 */
export function ToastStack({
  items,
  onDismiss,
}: {
  items: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  if (items.length === 0) return null;

  // Telefonda alt sekme çubuğunun üstünde durur: çubuk 57px (ölçüldü) +
  // güvenli alan + 12px boşluk. Çubuk lg'de gizlendiği için orada 12px.
  //
  // z-40: Dialog z-50. Bildirim pencerenin üstüne binince açık haberin
  // düğmelerini kapatıyordu — okunan şeyin önüne geçmemeli.
  return (
    <div
      className="pointer-events-none fixed right-3 bottom-[calc(69px+env(safe-area-inset-bottom))] z-40 flex w-[min(360px,calc(100vw-24px))] flex-col gap-2 lg:bottom-3"
      role="status"
      aria-live="polite"
    >
      {items.slice(0, 3).map((t) => (
        <Toast key={t.id} item={t} onDismiss={() => onDismiss(t.id)} />
      ))}
    </div>
  );
}

function Toast({ item, onDismiss }: { item: ToastItem; onDismiss: () => void }) {
  const tone = item.tone ?? 'info';

  const content = (
    <>
      {/* Sol kenarda tek çizgi renk: rozet koymadan türü söylüyor. */}
      <span className={cn('absolute inset-y-0 left-0 w-0.5', TONE_BAR[tone])} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-medium text-[var(--color-text-primary)]">
          {item.title}
        </p>
        {item.body && (
          <p className="mt-0.5 truncate text-xs text-[var(--color-text-muted)]">{item.body}</p>
        )}
      </div>
    </>
  );

  const cls =
    'surface-card pointer-events-auto relative flex items-start gap-2 overflow-hidden p-3 pl-4 text-left';

  return (
    <div className={cls}>
      {item.href ? (
        <a href={item.href} className="flex min-w-0 flex-1 items-start gap-2">
          {content}
        </a>
      ) : (
        content
      )}
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Bildirimi kapat"
        className="-m-1 shrink-0 rounded-[var(--radius-sm)] p-1 text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-text-primary)]"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
