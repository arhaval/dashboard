'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { X, Plus, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { User } from '@/types';
import { visibleSections, isActivePath } from './nav-config';
import { UserMenu } from './user-menu';

interface SidebarProps {
  user: User;
  onSignOut?: () => void;
  allowedPages?: string[];
  isOpen?: boolean;
  onClose?: () => void;
}

/** Yan menü: üstte logo + yeni iş + bölümler (kart), altında kullanıcı kartı. */
export function Sidebar({ user, onSignOut, allowedPages = [], isOpen = false, onClose }: SidebarProps) {
  const pathname = usePathname();
  const sections = visibleSections(user.role, allowedPages);
  const canCreateWork = sections.some((s) => s.items.some((i) => i.href === '/work-items'));

  // Bölüm katlama: arşiv kapalı başlar (içindeysen açık), diğerleri açık.
  const [collapsed, setCollapsed] = React.useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const s of sections) {
      if (s.archive) init[s.label] = !s.items.some((i) => isActivePath(pathname, i.href));
    }
    return init;
  });

  return (
    <aside
      className={cn(
        'z-40 flex w-[248px] flex-shrink-0 flex-col gap-2',
        // Telefon: kayan çekmece. Masaüstü: içerikten ayrı duran kart sütunu.
        'pt-safe pb-safe fixed inset-y-0 left-0 overscroll-contain bg-[var(--color-backdrop)] p-2 transition-transform duration-300 ease-in-out',
        'lg:static lg:translate-x-0 lg:bg-transparent lg:p-0',
        isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      )}
    >
      <div className="surface-card flex min-h-0 flex-1 flex-col overflow-hidden bg-[image:var(--surface-sidebar)]">
      {/* Logo */}
      <div className="flex h-[60px] flex-shrink-0 items-center justify-between border-b border-[var(--color-sidebar-border)] px-4">
        <Link href="/" onClick={onClose} className="flex items-center gap-2.5">
          <Image src="/logo.png" alt="" width={28} height={28} className="h-7 w-7 rounded-[8px]" />
          <span className="text-base font-semibold text-[var(--color-text-primary)]">Arhaval</span>
        </Link>
        <button
          onClick={onClose}
          className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] text-[var(--color-text-muted)] hover:bg-[var(--color-sidebar-bg-hover)] hover:text-[var(--color-text-primary)] lg:hidden"
          aria-label="Menüyü kapat"
          title="Menüyü kapat"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Yeni iş */}
      {canCreateWork && (
        <div className="px-3 pb-1 pt-3">
          <Link
            href="/work-items/new"
            onClick={onClose}
            className="surface-control flex items-center justify-center gap-2 px-3 py-2 text-sm text-[var(--color-text-primary)] transition hover:border-[var(--color-border-hover)]"
          >
            <Plus className="h-4 w-4" /> Yeni iş
          </Link>
        </div>
      )}

      {/* Navigasyon */}
      <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {sections.map((section) => {
          const isCollapsed = Boolean(collapsed[section.label]);
          return (
            <div key={section.label} className="mt-4 first:mt-1">
              <button
                onClick={() => setCollapsed((c) => ({ ...c, [section.label]: !c[section.label] }))}
                className="mb-1 flex w-full items-center justify-between rounded-[var(--radius-md)] px-2.5 py-1 text-xs text-[var(--color-sidebar-label)] hover:text-[var(--color-text-secondary)]"
              >
                {section.label}
                <ChevronDown className={cn('h-3 w-3 transition-transform', isCollapsed && '-rotate-90')} />
              </button>
              {!isCollapsed && (
                <ul className="space-y-0.5">
                  {section.items.map((item) => {
                    const active = isActivePath(pathname, item.href);
                    const Icon = item.icon;
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={onClose}
                          className={cn(
                            'flex items-center gap-2.5 rounded-[var(--radius-md)] px-2.5 py-2 text-sm transition-colors',
                            active
                              ? 'bg-[image:linear-gradient(90deg,rgba(255,255,255,0.035),rgba(255,255,255,0.095))] text-[var(--color-sidebar-text-active)]'
                              : 'text-[var(--color-sidebar-text)] hover:bg-[var(--color-sidebar-bg-hover)] hover:text-[var(--color-text-primary)]'
                          )}
                        >
                          <Icon className="h-4 w-4 flex-shrink-0" />
                          {item.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>
      </div>

      <div className="hidden lg:block"><UserMenu user={user} onSignOut={onSignOut} variant="card" /></div>
    </aside>
  );
}
