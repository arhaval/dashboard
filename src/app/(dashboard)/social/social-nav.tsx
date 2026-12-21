'use client';

/**
 * Sosyal Medya sekmeleri. Sidebar'da tek giriş var; bölümler burada ayrılıyor.
 *
 * Üç sekmenin görevi bilinçli olarak ayrı:
 *   Genel Bakış  → ne durumdayız
 *   Analiz       → neden böyle oldu
 *   Veri Merkezi → neyi tamamlamam gerekiyor
 *   X Masası     → X'te bugün ne oldu, ne tutuyor, ne haber var
 *   Haftalık giriş → TikTok, X, Kick'in elle girilen haftalık sayıları
 */

import { usePathname, useSearchParams } from 'next/navigation';
import { BarChart3, CalendarCheck, Database, LayoutDashboard, MessageSquare } from 'lucide-react';
import { Tabs } from '@/components/ui/tabs';
import { useNavAccess } from '@/components/layout/topbar-tools';

const TABS: { href: string; label: string; icon: typeof BarChart3; perm: string }[] = [
  { href: '/social', label: 'Genel Bakış', icon: LayoutDashboard, perm: 'social' },
  { href: '/social/x', label: 'X Masası', icon: MessageSquare, perm: 'x-desk' },
  { href: '/social/analytics', label: 'Analiz', icon: BarChart3, perm: 'social' },
  { href: '/social/data', label: 'Veri Merkezi', icon: Database, perm: 'social' },
  { href: '/social/haftalik', label: 'Haftalık giriş', icon: CalendarCheck, perm: 'social' },
];

export function SocialNav() {
  const pathname = usePathname();
  const params = useSearchParams();
  // Seçili ay sekmeler arasında korunur — kullanıcı ayı yeniden seçmesin.
  const month = params.get('month');
  const suffix = month ? `?month=${month}` : '';

  // X Masası ayrı yetki: Sosyal Medya'nın tamamına erişimi olmayan bir rol
  // yalnız onu görebilir. Erişemediği sekmeyi göstermek, tıklayıp geri
  // atılmaya davet etmek olurdu.
  const access = useNavAccess();
  const gorunur = access
    ? TABS.filter((t) => access.role === 'ADMIN' || access.allowedPages.includes(t.perm))
    : TABS;

  return (
    <Tabs
      className="mb-5"
      items={gorunur.map(({ href, label, icon }) => ({
        key: href,
        label,
        icon,
        href: `${href}${suffix}`,
        // '/social' bütün alt yolların öneki; tam eşleşme gerekiyor.
        active: href === '/social' ? pathname === '/social' : pathname.startsWith(href),
      }))}
    />
  );
}
