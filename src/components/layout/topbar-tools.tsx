'use client';

/**
 * Masaüstünde sayfa başlığının sağındaki sabit araçlar: sayfa arama (⌘K),
 * uygulamayı kur, bildirim. Rol ve yetkiyi kabuktan (NavAccess) okur; böylece
 * PageShell'i kullanan sayfaların bir şey geçirmesi gerekmez.
 */

import * as React from 'react';
import { InstallButton } from '@/components/notifications/install-button';
import { NotificationButton } from '@/components/notifications/notification-button';
import { CommandPalette } from './command-palette';

interface NavAccess { role: string; allowedPages: string[] }

const NavAccessContext = React.createContext<NavAccess | null>(null);
export const NavAccessProvider = NavAccessContext.Provider;

/**
 * Kullanıcının rolü ve erişebildiği sayfalar.
 *
 * Sekme çubukları bunu kullanır: erişilemeyen sayfaya sekme göstermek
 * kullanıcıyı tıklayıp geri atılmaya davet ediyor.
 */
export function useNavAccess(): NavAccess | null {
  return React.useContext(NavAccessContext);
}

export function TopbarTools() {
  const access = React.useContext(NavAccessContext);
  if (!access) return null;
  return (
    <div className="hidden items-center gap-2 lg:flex">
      <CommandPalette userRole={access.role} allowedPages={access.allowedPages} />
      <InstallButton iconOnly />
      <NotificationButton />
    </div>
  );
}
