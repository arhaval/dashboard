'use client';

/**
 * Telefonda alt sekme çubuğu — PWA'nın "uygulama" hissi buradan gelir.
 * Masaüstünde yok (lg ve üstünde sidebar var).
 *
 * Sekmeler rol + yetki matrisinden seçilir (nav-config tek kaynak):
 * tercih sırasındaki ilk görünür sayfalar (toplam 5 yuva), ortada "Yeni iş" (iş girebilen
 * rollerde), sağda tüm menüyü açan "Menü". Yöneticide: Ana sayfa · Görevler ·
 * + · Günlük · Menü. Yayıncıda: Ana sayfa · Yayınlarım · + · Ödemelerim · Menü.
 */

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { isActivePath, visibleSections, type NavItem } from './nav-config';

/** Alt çubukta gösterilmeye aday sayfalar, öncelik sırasıyla. */
const TAB_PRIORITY = ['/', '/gorevler', '/gunluk', '/work-items', '/payments', '/icerik-plani', '/social'];
/** Çubukta toplam 5 yuva: sekmeler + (varsa) "Yeni iş" + "Menü". */
const SLOTS = 5;

/** Alt çubukta kısa etiket (uzun menü adları sığmaz). */
const SHORT_LABEL: Record<string, string> = {
  '/': 'Ana sayfa',
  '/icerik-plani': 'İçerik',
  '/social': 'Sosyal',
};

export function pickTabs(role: string, allowedPages: string[], count: number): NavItem[] {
  const items = visibleSections(role, allowedPages).flatMap((s) => s.items);
  const byHref = new Map(items.map((i) => [i.href, i]));
  return TAB_PRIORITY.map((h) => byHref.get(h))
    .filter((i): i is NavItem => Boolean(i))
    .slice(0, count);
}

function Tab({ item, active, onPress }: { item: NavItem; active: boolean; onPress: (href: string) => void }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={() => onPress(item.href)}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex min-w-0 flex-1 flex-col items-center justify-center gap-1 py-1.5 text-[10px] font-medium',
        active ? 'text-[var(--color-text-primary)]' : 'text-[var(--color-text-muted)]'
      )}
    >
      <Icon className={cn('h-[22px] w-[22px]', active && 'text-[var(--color-accent-light)]')} strokeWidth={active ? 2.2 : 1.8} />
      <span className="max-w-full truncate">{SHORT_LABEL[item.href] ?? item.label}</span>
    </Link>
  );
}

export function MobileTabBar({
  role,
  allowedPages,
  menuOpen,
  onMenu,
}: {
  role: string;
  allowedPages: string[];
  menuOpen: boolean;
  onMenu: () => void;
}) {
  const pathname = usePathname();
  // Yerli uygulamada sekme dokunulduğu an seçilir; sunucu sayfayı hazırlarken
  // eski sekme yanık kalınca "web" gibi hissettiriyor. Basılan sekme, yol
  // değişene kadar seçili gösterilir (basıldığı yoldan ayrılınca kendiliğinden düşer).
  const [pending, setPending] = useState<{ href: string; from: string } | null>(null);
  const pendingHref = pending?.from === pathname ? pending.href : null;
  const press = (href: string) => setPending({ href, from: pathname });
  const canCreateWork = visibleSections(role, allowedPages).some((s) => s.items.some((i) => i.href === '/work-items'));
  const tabs = pickTabs(role, allowedPages, SLOTS - 1 - (canCreateWork ? 1 : 0));
  // "Yeni iş" ortada dursun: solda yarı (yukarı yuvarlanmış), sağda kalan + Menü.
  const half = Math.ceil(tabs.length / 2);
  // En uzun eşleşen sekme aktif: "/work-items/new" açıkken "/" değil "/work-items".
  const activeHref = tabs
    .map((t) => t.href)
    .filter((h) => isActivePath(pathname, h))
    .sort((a, b) => b.length - a.length)[0];
  const shownHref = pendingHref ?? activeHref;

  return (
    <nav
      aria-label="Alt menü"
      className="pb-safe flex-shrink-0 select-none border-t border-[var(--color-border)] bg-[var(--color-sidebar-bg)] [-webkit-touch-callout:none] lg:hidden"
    >
      <div className="flex h-14 items-stretch px-1">
        {tabs.slice(0, half).map((t) => <Tab key={t.href} item={t} active={!menuOpen && t.href === shownHref} onPress={press} />)}

        {canCreateWork && (
          <div className="flex flex-1 items-center justify-center">
            <Link
              href="/work-items/new"
              aria-label="Yeni iş"
              title="Yeni iş"
              className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-lg)] bg-[var(--color-accent)] text-white active:bg-[var(--color-accent-hover)]"
            >
              <Plus className="h-5 w-5" strokeWidth={2.4} />
            </Link>
          </div>
        )}

        {tabs.slice(half).map((t) => <Tab key={t.href} item={t} active={!menuOpen && t.href === shownHref} onPress={press} />)}

        <button
          type="button"
          onClick={onMenu}
          aria-expanded={menuOpen}
          className={cn(
            'flex min-w-0 flex-1 flex-col items-center justify-center gap-1 py-1.5 text-[10px] font-medium',
            menuOpen ? 'text-[var(--color-text-primary)]' : 'text-[var(--color-text-muted)]'
          )}
        >
          <Menu className={cn('h-[22px] w-[22px]', menuOpen && 'text-[var(--color-accent-light)]')} strokeWidth={menuOpen ? 2.2 : 1.8} />
          <span>Menü</span>
        </button>
      </div>
    </nav>
  );
}
