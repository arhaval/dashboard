'use client';

import * as React from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Sidebar, Header } from '@/components/layout';
import { NewsWatcher } from '@/components/layout/news-watcher';
import { NavAccessProvider } from '@/components/layout/topbar-tools';
import { MobileTabBar } from '@/components/layout/mobile-tab-bar';
import { useBackClose } from '@/hooks/use-back-close';
import { createClient } from '@/lib/supabase/client';
import type { User } from '@/types';

interface DashboardShellProps {
  user: User;
  allowedPages: string[];
  children: React.ReactNode;
}

/**
 * Uygulama kabuğu: koyu zemin üstünde [yan menü kartı | kayan içerik].
 * Masaüstünde ayrı üst çubuk yok; sayfa başlığı o işi görür (PageShell).
 * Telefonda üstte ince çubuk, altta sekme çubuğu (uygulama gibi), tüm menü
 * "Menü" sekmesinden soldan kayan çekmece olarak açılır.
 */
export function DashboardShell({ user, allowedPages, children }: DashboardShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const supabase = createClient();
  const [sidebarOpen, setSidebarOpen] = React.useState(false);

  useBackClose(sidebarOpen, () => setSidebarOpen(false));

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

  const access = React.useMemo(() => ({ role: user.role, allowedPages }), [user.role, allowedPages]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  return (
    // fixed inset-0: kabuk ekranı tam kaplar (dvh/klavye/adres çubuğu derdi
    // yok), belge kaymaz. Yalnız <main> kayar; yatay taşma orada kesilir,
    // geniş tablo ve ızgaralar kendi kaplarında kayar.
    <NavAccessProvider value={access}>
      <div className="app-shell fixed inset-0 bg-[var(--color-backdrop)] bg-[image:radial-gradient(60%_45%_at_60%_0%,#121416_0%,transparent_100%)] lg:p-2">
        <div className="px-safe flex h-full overflow-hidden">
          <Sidebar
            user={user}
            onSignOut={handleSignOut}
            allowedPages={allowedPages}
            isOpen={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
          />

          {sidebarOpen && (
            <div className="fixed inset-0 z-30 bg-black/65 backdrop-blur-sm lg:hidden" onClick={() => setSidebarOpen(false)} />
          )}

          <div className="flex min-w-0 flex-1 flex-col">
            <Header user={user} onSignOut={handleSignOut} />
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
      {/* Hangi sayfada olursa olsun yeni haber bildirimi çıksın. */}
      <NewsWatcher />
    </NavAccessProvider>
  );
}
