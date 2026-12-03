'use client';

import * as React from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Sidebar, Header } from '@/components/layout';
import { MobileTabBar } from '@/components/layout/mobile-tab-bar';
import { createClient } from '@/lib/supabase/client';
import type { User } from '@/types';

interface DashboardShellProps {
  user: User;
  allowedPages: string[];
  children: React.ReactNode;
}

/**
 * Tessera tarzı uygulama çerçevesi:
 *   koyu zemin → yuvarlak çerçeve → [sidebar | (üst bar + kayan içerik)]
 * Navigasyon tek yerde: sidebar (ikon şeridi tekrar ettiği için kaldırıldı).
 * Mobilde çerçeve kalkar: altta sekme çubuğu (uygulama gibi), tüm menü
 * "Menü" sekmesinden soldan kayan çekmece olarak açılır.
 */
export function DashboardShell({ user, allowedPages, children }: DashboardShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const supabase = createClient();
  const [sidebarOpen, setSidebarOpen] = React.useState(false);

  // Sayfa değişince mobil çekmeceyi kapat
  React.useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  // Mobil çekmece açıkken arka planı kilitle
  React.useEffect(() => {
    const isMobile = window.matchMedia('(max-width: 1023px)').matches;
    if (sidebarOpen && isMobile) document.body.classList.add('sidebar-open');
    else document.body.classList.remove('sidebar-open');
    return () => document.body.classList.remove('sidebar-open');
  }, [sidebarOpen]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  return (
    // fixed inset-0: kabuk ekranı tam kaplar (dvh/klavye/adres çubuğu derdi
    // yok), belge kaymaz. Yalnız <main> kayar; yatay taşma orada kesilir,
    // geniş tablo ve ızgaralar kendi kaplarında kayar.
    <div className="app-shell px-safe fixed inset-0 bg-[var(--color-backdrop)] lg:p-3">
      <div className="flex h-full overflow-hidden bg-[var(--color-bg-primary)] lg:rounded-[18px] lg:border lg:border-[var(--color-border)]">
        <Sidebar
          userRole={user.role}
          allowedPages={allowedPages}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />

        {sidebarOpen && (
          <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setSidebarOpen(false)} />
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <Header
            user={user}
            allowedPages={allowedPages}
            onSignOut={handleSignOut}
          />
          <main className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">{children}</main>
          <MobileTabBar
            role={user.role}
            allowedPages={allowedPages}
            menuOpen={sidebarOpen}
            onMenu={() => setSidebarOpen((prev) => !prev)}
          />
        </div>
      </div>
    </div>
  );
}
