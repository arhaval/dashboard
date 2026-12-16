'use client';

/**
 * Yan menü. Üç kart alt alta: menü (logo · görünüm satırı · sayfalar), "Yeni iş"
 * kartı ve kullanıcı kartı. Tek sayfalı bölümler düz satır, çok sayfalı bölümler
 * açılır gruptur; içinde bulunulan grup kendiliğinden açık gelir.
 * Masaüstünde ikon şeridine daralır (tercih tarayıcıda saklanır).
 */

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { ChevronRight, ChevronsUpDown, PanelLeftClose, PanelLeftOpen, Plus, X, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { buttonClass } from '@/components/ui/button';
import { tr } from '@/lib/i18n';
import type { User } from '@/types';
import { visibleSections, visiblePages, activeMenuHref } from './nav-config';
import { OPEN_PALETTE_EVENT, MIN_PAGES_FOR_SEARCH } from './command-palette';
import { UserMenu } from './user-menu';

interface SidebarProps {
  user: User;
  onSignOut?: () => void;
  allowedPages?: string[];
  isOpen?: boolean;
  onClose?: () => void;
}

const NARROW_KEY = 'arhaval-menu-dar';

const ROW = 'flex w-full items-center gap-2.5 rounded-[var(--radius-md)] px-2.5 py-2 text-sm transition-colors';
const ROW_IDLE = 'text-[var(--color-sidebar-text)] hover:bg-[var(--color-sidebar-bg-hover)] hover:text-[var(--color-text-primary)]';
const ROW_ACTIVE = 'bg-[image:var(--surface-nav-active)] text-[var(--color-sidebar-text-active)] shadow-[var(--edge-light)]';
const ICON_BUTTON = 'flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-sidebar-bg-hover)] hover:text-[var(--color-text-primary)]';

function NavLink({ href, label, icon: Icon, active, narrow, nested, onClick }: {
  href: string; label: string; icon: LucideIcon; active: boolean; narrow: boolean; nested?: boolean; onClick?: () => void;
}) {
  return (
    <Link href={href} onClick={onClick} title={narrow ? label : undefined} aria-label={narrow ? label : undefined}
      aria-current={active ? 'page' : undefined}
      className={cn(ROW, nested && 'pl-8', narrow && 'lg:justify-center lg:px-0', active ? ROW_ACTIVE : ROW_IDLE)}>
      <Icon className="h-4 w-4 flex-shrink-0" />
      <span className={cn('truncate', narrow && 'lg:hidden')}>{label}</span>
    </Link>
  );
}

export function Sidebar({ user, onSignOut, allowedPages = [], isOpen = false, onClose }: SidebarProps) {
  const pathname = usePathname();
  const sections = visibleSections(user.role, allowedPages);
  const items = sections.flatMap((s) => s.items);
  const activeHref = activeMenuHref(pathname, user.role, allowedPages);
  const canCreateWork = items.some((i) => i.href === '/work-items');
  const canSearch = visiblePages(user.role, allowedPages).length >= MIN_PAGES_FOR_SEARCH;

  // Elle açılıp kapatılan gruplar; dokunulmamış grup, içindeysen açıktır.
  const [toggled, setToggled] = React.useState<Record<string, boolean>>({});
  const [narrow, setNarrow] = React.useState(false);
  React.useEffect(() => { setNarrow(window.localStorage.getItem(NARROW_KEY) === '1'); }, []);
  const changeNarrow = (v: boolean) => {
    setNarrow(v);
    window.localStorage.setItem(NARROW_KEY, v ? '1' : '0');
  };

  const wide = narrow && 'lg:hidden';

  return (
    <aside
      className={cn(
        'z-40 flex w-[264px] flex-shrink-0 flex-col gap-2',
        narrow ? 'lg:w-[68px]' : 'lg:w-[248px]',
        // Telefon: kayan çekmece. Masaüstü: içerikten ayrı duran kart sütunu.
        'pt-safe pb-safe fixed inset-y-0 left-0 overscroll-contain bg-[var(--color-backdrop)] p-2 transition-transform duration-300 ease-in-out',
        'lg:static lg:translate-x-0 lg:bg-transparent lg:p-0',
        isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      )}
    >
      <div className="surface-card flex min-h-0 flex-1 flex-col overflow-hidden bg-[image:var(--surface-sidebar)]">
        <div className={cn('flex h-14 flex-shrink-0 items-center justify-between px-4', narrow && 'lg:justify-center lg:px-0')}>
          <Link href="/" onClick={onClose} className={cn('flex items-center gap-2.5', wide)}>
            <Image src="/logo.png" alt="" width={26} height={26} className="h-[26px] w-[26px]" />
            <span className="text-[17px] text-[var(--color-text-primary)]">Arhaval</span>
          </Link>
          <button type="button" onClick={onClose} className={cn(ICON_BUTTON, 'lg:hidden')} aria-label="Menüyü kapat" title="Menüyü kapat">
            <X className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => changeNarrow(!narrow)} className={cn(ICON_BUTTON, 'hidden lg:flex', !narrow && '-mr-1.5')}
            aria-label={narrow ? 'Menüyü genişlet' : 'Menüyü daralt'} title={narrow ? 'Menüyü genişlet' : 'Menüyü daralt'}>
            {narrow ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>

        {/* Görünüm satırı: kimin gözünden bakılıyor; masaüstünde sayfa aramayı açar */}
        <button type="button" disabled={!canSearch} onClick={() => window.dispatchEvent(new Event(OPEN_PALETTE_EVENT))}
          title={canSearch ? 'Sayfaya git (Ctrl+K)' : undefined}
          className={cn('flex flex-shrink-0 items-center gap-2.5 border-y border-[var(--color-sidebar-border)] px-3 py-3 text-left transition-colors max-lg:pointer-events-none enabled:hover:bg-[var(--color-sidebar-bg-hover)]', narrow && 'lg:justify-center lg:px-0')}>
          <span className="surface-metal flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-[var(--radius-md)] text-[15px] font-semibold">A</span>
          <span className={cn('min-w-0 flex-1', wide)}>
            <span className="block truncate text-sm leading-tight text-[var(--color-text-primary)]">{user.role === 'ADMIN' ? 'Yönetim paneli' : 'Ekip paneli'}</span>
            <span className="block truncate text-xs text-[var(--color-text-muted)]">{tr.roles[user.role as keyof typeof tr.roles] ?? user.role} görünümü</span>
          </span>
          {canSearch && <ChevronsUpDown className={cn('hidden h-4 w-4 flex-shrink-0 text-[var(--color-text-muted)] lg:block', wide)} />}
        </button>

        <nav aria-label="Ana menü" className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-3">
          {sections.map((section) => {
            // Az sayfalı rollerde grup açmak fazladan tık; hepsi düz durur.
            const flat = !canSearch || section.main || section.items.length === 1;
            if (flat) {
              return section.items.map((i) => (
                <NavLink key={i.href} {...i} active={i.href === activeHref} narrow={narrow} onClick={onClose} />
              ));
            }
            const inside = section.items.some((i) => i.href === activeHref);
            const open = toggled[section.label] ?? inside;
            const Icon = section.icon;
            return (
              <div key={section.label}>
                <button type="button" aria-expanded={open} title={narrow ? section.label : undefined} aria-label={section.label}
                  onClick={() => {
                    // Dar menüde grup ikonu önce menüyü genişletir, sonra grubu gösterir.
                    if (narrow) changeNarrow(false);
                    setToggled((t) => ({ ...t, [section.label]: narrow ? true : !open }));
                  }}
                  className={cn(ROW, narrow && 'lg:justify-center lg:px-0', inside ? narrow ? cn(ROW_ACTIVE, 'max-lg:bg-none max-lg:shadow-none') : 'text-[var(--color-text-primary)] hover:bg-[var(--color-sidebar-bg-hover)]' : ROW_IDLE)}>
                  <Icon className="h-4 w-4 flex-shrink-0" />
                  <span className={cn('flex-1 truncate text-left', wide)}>{section.label}</span>
                  <ChevronRight className={cn('h-4 w-4 flex-shrink-0 transition-transform', open && 'rotate-90', wide)} />
                </button>
                {open && (
                  <div className={cn('mt-1 space-y-0.5', wide)}>
                    {section.items.map((i) => (
                      <NavLink key={i.href} {...i} active={i.href === activeHref} narrow={false} nested onClick={onClose} />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </div>

      {canCreateWork && (narrow ? (
        <Link href="/work-items/new" onClick={onClose} title="Yeni iş" aria-label="Yeni iş" className={buttonClass({ className: 'w-full px-0' })}>
          <Plus className="h-4 w-4" />
        </Link>
      ) : (
        <div className="surface-card surface-promo p-3 text-center">
          <div className="[@media(max-height:760px)]:hidden">
            <span className="surface-control mx-auto flex h-9 w-9 items-center justify-center text-[var(--color-text-primary)]"><Plus className="h-4 w-4" /></span>
            <p className="mt-2.5 text-[15px] text-[var(--color-text-primary)]">Yeni kayıt</p>
            <p className="mb-3 mt-1 text-xs leading-[1.45] text-[var(--color-text-muted)]">Yaptığın işi gir, onayı ve ücreti buradan yürüsün</p>
          </div>
          <Link href="/work-items/new" onClick={onClose} className={buttonClass({ size: 'sm', className: 'w-full' })}>Yeni iş</Link>
        </div>
      ))}

      <div className="hidden lg:block"><UserMenu user={user} onSignOut={onSignOut} variant={narrow ? 'rail' : 'card'} /></div>
    </aside>
  );
}
