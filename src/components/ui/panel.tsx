/**
 * Panel: başlık satırı olan kart. Ana Sayfa'daki "Bugün yapmalıyız / Ne yapabiliriz" kartlarının dili:
 * üstte başlık (+ sayı, + soluk ipucu) ve sağda işlem, altında ince çizgiyle ayrılmış içerik.
 *
 *   <BoardSection title="Bugün" hint="…">
 *   <Panel>
 *     <PanelHeader title="Biten maçlar" count={5} hint="Son 48 saat" actions={<Button size="sm">…</Button>} />
 *     <PanelLabel>Kapak fotoğrafı</PanelLabel>
 *     <PanelBody>…</PanelBody>
 *   </Panel>
 *
 * Satır listeleri doğrudan Panel'in içine `divide-y` ile konur; kart içinde kart açılmaz.
 */

import * as React from 'react';
import { cn } from '@/lib/utils';

export function Panel({ className, ...props }: React.HTMLAttributes<HTMLElement>) {
  return (
    <section
      className={cn('relative overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)]', className)}
      {...props}
    />
  );
}

interface PanelHeaderProps {
  title: React.ReactNode;
  /** Başlığın yanında soluk sayı (0 ya da yoksa gösterilmez). */
  count?: number;
  /** Başlığın altında tek satır soluk bilgi. */
  hint?: React.ReactNode;
  /** Sağdaki işlem(ler). */
  actions?: React.ReactNode;
  /** Başlık düzeyi; bölüm başlığının (BoardSection, h2) altında h3. */
  as?: 'h2' | 'h3';
}

export function PanelHeader({ title, count, hint, actions, as: Baslik = 'h3' }: PanelHeaderProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] px-4 py-3">
      <div className="min-w-0">
        <Baslik className="truncate text-sm font-semibold text-[var(--color-text-primary)]">
          {title}
          {count != null && count > 0 && <span className="ml-2 font-mono text-xs font-normal text-[var(--color-text-muted)]">{count}</span>}
        </Baslik>
        {hint && <p className="mt-0.5 truncate text-xs text-[var(--color-text-muted)]">{hint}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Panel içinde grup etiketi (soluk, küçük, büyük harf). */
export function PanelLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="px-4 pb-2 pt-4 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-muted)]">
      {children}
    </p>
  );
}

/** Panel içeriği için standart iç boşluk. */
export function PanelBody({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('px-4 pb-4', className)} {...props} />;
}

/** Panelin boş hâli: tek satır soluk metin (Ana Sayfa "Henüz kayıt yok." gibi). */
export function PanelEmpty({ children }: { children: React.ReactNode }) {
  return <p className="px-4 py-6 text-sm text-[var(--color-text-muted)]">{children}</p>;
}

/**
 * Bölüm: Ana Sayfa'nın "Bugün", "Bu hafta" başlığı. 15 px başlık, altında soluk tek satır, sağda işlemler;
 * altında paneller 12 px aralıkla.
 */
export function BoardSection({ title, hint, actions, children }: { title: string; hint?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-[var(--color-text-primary)]">{title}</h2>
          {hint && <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">{hint}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  );
}
