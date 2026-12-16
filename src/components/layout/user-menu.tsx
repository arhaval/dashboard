'use client';

/**
 * Kullanıcı kartı + menüsü (profil, çıkış). Masaüstünde yan menünün altında
 * geniş kart, telefonda üst çubukta küçük düğme olarak durur.
 */

import * as React from 'react';
import Link from 'next/link';
import { ChevronsUpDown, LogOut, User as UserIcon } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { tr } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { User } from '@/types';

interface UserMenuProps {
  user: User;
  onSignOut?: () => void;
  /** card: yan menü altı, menü yukarı açılır; rail: daraltılmış menüde yalnız avatar. compact: yalnız avatar, menü aşağı açılır. */
  variant: 'card' | 'compact' | 'rail';
}

export function UserMenu({ user, onSignOut, variant }: UserMenuProps) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  const card = variant === 'card';
  const role = tr.roles[user.role as keyof typeof tr.roles] || user.role;

  React.useEffect(() => {
    if (!open) return;
    const outside = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', outside);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', outside); document.removeEventListener('keydown', esc); };
  }, [open]);

  const item = 'flex w-full items-center gap-3 rounded-[var(--radius-sm)] px-3 py-2.5 text-sm transition-colors';

  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label="Kullanıcı menüsü"
        className={cn('flex items-center gap-2.5 text-left transition', variant !== 'compact' ? cn('surface-card w-full p-2.5 hover:border-[var(--color-border-hover)]', !card && 'justify-center') : 'rounded-[var(--radius-md)] p-0.5')}>
        <Avatar src={user.avatar_url} name={user.full_name} size={variant === 'compact' ? 'sm' : 'md'} />
        {card && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm leading-tight text-[var(--color-text-primary)]">{user.full_name}</span>
              <span className="block truncate text-xs text-[var(--color-text-muted)]">{role}</span>
            </span>
            <ChevronsUpDown className="h-4 w-4 flex-shrink-0 text-[var(--color-text-muted)]" />
          </>
        )}
      </button>

      {open && (
        <div className={cn('surface-card absolute z-50 w-60 max-w-[calc(100vw-1rem)] p-1.5 animate-fade-in', variant !== 'compact' ? 'bottom-full left-0 mb-2' : 'right-0 top-full mt-2')}>
          <div className="mb-1 border-b border-[var(--color-border)] px-3 pb-2.5 pt-1.5">
            <p className="truncate text-sm text-[var(--color-text-primary)]">{user.full_name}</p>
            <p className="truncate text-xs text-[var(--color-text-muted)]">{user.email}</p>
          </div>
          <Link href={`/team/${user.id}`} onClick={() => setOpen(false)}
            className={cn(item, 'text-[var(--color-text-secondary)] hover:bg-white/5 hover:text-[var(--color-text-primary)]')}>
            <UserIcon className="h-4 w-4" /> {tr.header.profile}
          </Link>
          <button type="button" onClick={() => { setOpen(false); onSignOut?.(); }}
            className={cn(item, 'text-[var(--color-error)] hover:bg-[var(--color-error-muted)]')}>
            <LogOut className="h-4 w-4" /> {tr.header.signOut}
          </button>
        </div>
      )}
    </div>
  );
}
