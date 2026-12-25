'use client';

/**
 * Anlık bildirim (toast).
 *
 * CLAUDE.md'deki bileşen tablosunda yoktu; panelde o yüzden hiç anlık bildirim
 * yoktu — bir şey olduğunda kullanıcı ancak sayfayı yenileyince görüyordu.
 *
 * Biçim panelin kuralları: surface-card, kenarsız rozet, gölge yok, renk
 * anlam taşır (mavi = otomatik/bilgi). Sağ üstte, başlık satırının altında
 * çıkar ve kendiliğinden kapanır; üstüne gelince ya da odaklanınca bekler,
 * telefonda sağa kaydırınca gider.
 *
 * Altta durmaz: iOS ana ekran uygulamasında alta sabitlenen öğe yanlış yere
 * düşüyor ve sekme çubuğuna yapışık kalıyordu (kullanıcı, 2026-12-25).
 */

import * as React from 'react';
import Link from 'next/link';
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

/** Okumaya yeten, ekranda takılı kalmayan süre. */
const VISIBLE_MS = 8000;
/** Bu kadar sağa kaydırınca kapanır. */
const SWIPE_PX = 50;

/** Bildirim yığını; en fazla üç tane, fazlası ekranı kaplıyor. */
export function ToastStack({
  items,
  above = false,
  onDismiss,
}: {
  items: ToastItem[];
  /** Açık pencerenin de üstünde: o pencerede yapılan işin hatası. */
  above?: boolean;
  onDismiss: (id: string) => void;
}) {
  if (items.length === 0) return null;

  // Telefonda üst çubuğun üstüne biner (yerli bildirim gibi), sayfa başlığını
  // örtmez; masaüstünde sayfa başlığının altında durur.
  // z-40: Dialog z-50; bildirim açık pencerenin düğmelerini kapatmamalı.
  return (
    <div
      className={cn('pointer-events-none fixed right-3 top-[calc(4px+env(safe-area-inset-top))] flex w-[min(360px,calc(100vw-24px))] flex-col gap-2 lg:top-[68px]', above ? 'z-[60]' : 'z-40')}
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
  const [held, setHeld] = React.useState(false);
  const touchX = React.useRef<number | null>(null);
  const dismiss = React.useRef(onDismiss);
  React.useEffect(() => { dismiss.current = onDismiss; }, [onDismiss]);

  React.useEffect(() => {
    if (held) return;
    const timer = setTimeout(() => dismiss.current(), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [held]);

  const content = (
    <>
      {/* Sol kenarda tek çizgi renk: rozet koymadan türü söylüyor. */}
      <span className={cn('absolute inset-y-0 left-0 w-0.5', TONE_BAR[tone])} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-[var(--color-text-primary)] max-lg:truncate lg:line-clamp-2">
          {item.title}
        </p>
        {item.body && (
          <p className="mt-0.5 truncate text-xs text-[var(--color-text-muted)]">{item.body}</p>
        )}
      </div>
    </>
  );

  const cls =
    'toast-in surface-card pointer-events-auto relative flex items-start gap-2 overflow-hidden p-3 pl-4 text-left';

  return (
    <div
      className={cls}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (touchX.current != null && e.changedTouches[0].clientX - touchX.current > SWIPE_PX) onDismiss();
        touchX.current = null;
      }}
    >
      {item.href ? (
        <Link href={item.href} onClick={onDismiss} className="flex min-w-0 flex-1 items-start gap-2">
          {content}
        </Link>
      ) : (
        content
      )}
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Bildirimi kapat"
        className="-m-2 shrink-0 rounded-[var(--radius-sm)] p-2 text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-text-primary)]"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
