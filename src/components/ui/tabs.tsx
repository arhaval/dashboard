/**
 * Tabs — tek kaynak.
 *
 *  Tabs             → sayfa sekmeleri: tek çerçeve içinde yan yana. Aktif:
 *                     yükseltilmiş zemin + beyaz yazı; pasif: soluk.
 *  SegmentedControl → kart içi geçiş (Tümü / Yayınlar …). Aktif: yükseltilmiş
 *                     nötr zemin.
 *  PanelTabs        → aynı sayfada panel değiştiren GERÇEK sekmeler (WAI-ARIA tabs,
 *                     klavye); istemci bileşeni olduğu için ayrı dosyada: panel-tabs.tsx.
 *
 * Tabs ve SegmentedControl hook içermez: öğe `href` taşırsa bağlantı, `onClick`
 * taşırsa buton çizer — sunucu sayfaları da istemci bileşenleri de kullanabilir.
 * URL'e göre aktifliği kendisi bulan sürüm için bkz. link-tabs.tsx.
 */

import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface TabItem {
  key: string;
  label: React.ReactNode;
  icon?: LucideIcon;
  count?: number;
  href?: string;
  onClick?: () => void;
  active?: boolean;
}

export function TabInner({ item }: { item: TabItem }) {
  const Icon = item.icon;
  return (
    <>
      {Icon && <Icon className="h-4 w-4" />}
      {item.label}
      {item.count !== undefined && (
        <span className="text-xs tabular-nums text-[var(--color-text-muted)]">{item.count}</span>
      )}
    </>
  );
}

export const TAB_SATIRI = 'surface-control flex w-fit max-w-full gap-0.5 overflow-x-auto p-1 [scrollbar-width:none]';

export function tabSinifi(active?: boolean) {
  return cn(
    'flex items-center gap-2 whitespace-nowrap rounded-[7px] px-3 py-1.5 text-sm transition-colors',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-text-secondary)]',
    active
      ? 'bg-white/[0.08] text-[var(--color-text-primary)]'
      : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)]'
  );
}

export function Tabs({ items, className }: { items: TabItem[]; className?: string }) {
  return (
    <nav className={cn(TAB_SATIRI, className)} aria-label="Sekmeler">
      {items.map((item) => {
        const cls = tabSinifi(item.active);
        return item.href ? (
          <Link key={item.key} href={item.href} className={cls} aria-current={item.active ? 'page' : undefined}>
            <TabInner item={item} />
          </Link>
        ) : (
          <button key={item.key} type="button" onClick={item.onClick} className={cls} aria-pressed={item.active}>
            <TabInner item={item} />
          </button>
        );
      })}
    </nav>
  );
}

export function SegmentedControl({ items, className }: { items: TabItem[]; className?: string }) {
  return (
    <div className={cn('surface-control inline-flex p-1', className)}>
      {items.map((item) => {
        const Icon = item.icon;
        const cls = cn(
          'flex items-center gap-1.5 whitespace-nowrap rounded-[7px] px-2.5 py-1 text-[13px] transition-colors',
          item.active
            ? 'bg-white/[0.08] text-[var(--color-text-primary)]'
            : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)]'
        );
        const inner = (
          <>
            {Icon && <Icon className="h-3.5 w-3.5" />}
            {item.label}
            {item.count !== undefined && <span className="tabular-nums opacity-70">{item.count}</span>}
          </>
        );
        return item.href ? (
          <Link key={item.key} href={item.href} className={cls} aria-current={item.active ? 'page' : undefined}>
            {inner}
          </Link>
        ) : (
          <button key={item.key} type="button" onClick={item.onClick} aria-pressed={item.active} className={cls}>
            {inner}
          </button>
        );
      })}
    </div>
  );
}
