'use client';

/**
 * Telefon ve tabletteki üst çubuk: logo + bildirim + kullanıcı.
 * Masaüstünde yoktur: logo ve kullanıcı yan menüde, arama ve bildirim sayfa
 * başlığının sağındadır (bkz. topbar-tools.tsx).
 */

import Image from 'next/image';
import Link from 'next/link';
import { InstallButton } from '@/components/notifications/install-button';
import { NotificationButton } from '@/components/notifications/notification-button';
import type { User } from '@/types';
import { UserMenu } from './user-menu';

interface HeaderProps { user: User; onSignOut?: () => void }

export function Header({ user, onSignOut }: HeaderProps) {
  return (
    <header className="pt-safe flex-shrink-0 border-b border-[var(--color-border)] bg-[var(--color-bg-primary)] lg:hidden">
      <div className="flex h-14 items-center justify-between gap-3 px-4">
        <Link href="/" className="flex items-center gap-2" aria-label="Ana sayfa">
          <Image src="/logo.png" alt="" width={24} height={24} className="h-6 w-6" />
          <span className="text-base font-semibold text-[var(--color-text-primary)]">Arhaval</span>
        </Link>
        <div className="flex items-center gap-2">
          <InstallButton />
          <NotificationButton />
          <UserMenu user={user} onSignOut={onSignOut} variant="compact" />
        </div>
      </div>
    </header>
  );
}
