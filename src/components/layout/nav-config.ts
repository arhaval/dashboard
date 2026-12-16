/**
 * Navigation config — tek kaynak.
 * Sidebar, ikon şeridi ve ⌘K arama aynı listeyi kullanır; görünürlük
 * kuralı (rol + yetki matrisi) da burada tek yerde.
 */

import {
  LayoutDashboard, Users, FileText, CreditCard, PiggyBank, BarChart3,
  FileOutput, CalendarDays, ClipboardList, Tv2, PlayCircle, Handshake,
  Lightbulb, ShieldCheck, Sparkles, NotebookPen, Wallet,
  Archive, Building2, Coins, Palette, type LucideIcon, ListChecks } from 'lucide-react';
import { tr } from '@/lib/i18n';
import type { PageKey } from '@/constants/permissions';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Page-access key checked against the role's allowed pages. */
  perm?: PageKey;
  /** Admin-only items (not part of the editable matrix, e.g. settings). */
  adminOnly?: boolean;
  /** Sadece admin dışı roller (admin'in tam yetkili karşılığı başka sayfada). */
  memberOnly?: boolean;
  /** Role özel etiket (ör. çalışan için "İş Takibi" → "Yayınlarım"). */
  roleLabels?: Partial<Record<string, string>>;
}

export interface NavSection {
  label: string;
  /** İkon şeridinde bu bölümü temsil eden ikon. */
  icon: LucideIcon;
  items: NavItem[];
  /** Grup açılmadan düz satırlar hâlinde durur (en sık açılanlar). */
  main?: boolean;
}

/**
 * Menü modüllere göre değil İŞE göre bölünmüş (İÇERİK, PARA, EKİP...).
 * Arşivdekiler son kayıt tarihine bakılarak seçildi — silinmediler, sadece
 * her açılışta göz önünde değiller.
 */
export const NAV_SECTIONS: NavSection[] = [
  {
    label: 'Ana menü',
    icon: LayoutDashboard,
    main: true,
    items: [
      { label: tr.nav.dashboard, href: '/', icon: LayoutDashboard, perm: 'dashboard' },
      { label: 'Görevler', href: '/gorevler', icon: ListChecks, adminOnly: true },
      { label: 'Günlük', href: '/gunluk', icon: NotebookPen, perm: 'journal' },
    ],
  },
  {
    label: 'İçerik',
    icon: ClipboardList,
    items: [
      { label: 'İçerik Takip', href: '/icerik-plani', icon: ClipboardList, perm: 'content-plan' },
      { label: 'İçerik Motoru', href: '/motor', icon: Sparkles, perm: 'content-engine' },
      { label: 'Fikir Havuzu', href: '/fikir-havuzu', icon: Lightbulb, perm: 'idea-pool' },
      { label: 'İçerik Performansı', href: '/icerik-performansi', icon: PlayCircle, perm: 'content-performance' },
      { label: 'Görsel Stüdyosu', href: '/gorsel-studyosu', icon: Palette, perm: 'visual-studio' },
      { label: tr.nav.social, href: '/social', icon: BarChart3, perm: 'social' },
    ],
  },
  {
    label: 'Para',
    icon: Wallet,
    items: [
      {
        label: tr.nav.workItems, href: '/work-items', icon: FileText, perm: 'work-items',
        roleLabels: { PUBLISHER: 'Yayınlarım', EDITOR: 'İşlerim', VOICE: 'İşlerim' },
      },
      {
        label: tr.nav.payments, href: '/payments', icon: CreditCard, perm: 'payments',
        roleLabels: { PUBLISHER: 'Ödemelerim', EDITOR: 'Ödemelerim', VOICE: 'Ödemelerim' },
      },
      { label: tr.nav.finance, href: '/finance', icon: PiggyBank, perm: 'finance' },
      { label: 'Ekstra İşler', href: '/ekstra-isler', icon: Building2, adminOnly: true },
      { label: 'Ücretler', href: '/ucretler', icon: Coins, adminOnly: true },
      { label: 'Ücretlerim', href: '/ucretlerim', icon: Coins, memberOnly: true },
    ],
  },
  {
    label: 'Ekip',
    icon: Users,
    items: [{ label: tr.nav.team, href: '/team', icon: Users, perm: 'team' }],
  },
  {
    label: 'Rapor',
    icon: FileOutput,
    items: [
      { label: 'Aylık Rapor', href: '/reports', icon: FileOutput, perm: 'reports' },
      { label: 'Haftalık Rapor', href: '/reports/weekly', icon: ClipboardList, perm: 'reports' },
    ],
  },
  {
    label: 'Arşiv',
    icon: Archive,
    items: [
      { label: 'Sponsorluklar', href: '/sponsorluklar', icon: Handshake, perm: 'sponsors' },
      { label: 'Haftalık Program', href: '/content/schedule', icon: CalendarDays, perm: 'schedule' },
      { label: 'OBS Overlay', href: '/obs', icon: Tv2, perm: 'obs' },
      // Maçlar modülü kaldırıldı (matches/layout.tsx her şeyi ana sayfaya yönlendirir).
      { label: 'Nakit Akışı', href: '/nakit', icon: Wallet, adminOnly: true },
    ],
  },
  {
    label: 'Ayarlar',
    icon: ShieldCheck,
    items: [{ label: 'Roller & Yetkiler', href: '/ayarlar/yetkiler', icon: ShieldCheck, adminOnly: true }],
  },
];

/** Rol + yetki matrisine göre görünür mü? (tek kural) */
export function canSeeItem(item: NavItem, role: string, allowedPages: string[] = []): boolean {
  if (item.adminOnly) return role === 'ADMIN';
  if (item.memberOnly) return role !== 'ADMIN';
  if (item.perm) return role === 'ADMIN' || allowedPages.includes(item.perm);
  return true;
}

/** Bölümleri görünür öğeleriyle döndürür; boş bölümler atlanır. */
export function visibleSections(role: string, allowedPages: string[] = []) {
  return NAV_SECTIONS
    .map((s) => ({
      ...s,
      items: s.items
        .filter((i) => canSeeItem(i, role, allowedPages))
        .map((i) => ({ ...i, label: i.roleLabels?.[role] ?? i.label })),
    }))
    .filter((s) => s.items.length > 0);
}

export function isActivePath(pathname: string, href: string): boolean {
  return pathname === href || (href !== '/' && pathname.startsWith(href));
}

/** Açık sayfanın menüdeki karşılığı: en uzun eşleşen adres ("/reports/weekly", "/reports" değil). */
export function activeNavHref(pathname: string, items: Pick<NavItem, 'href'>[]): string | undefined {
  return items
    .map((i) => i.href)
    .filter((h) => isActivePath(pathname, h))
    .sort((a, b) => b.length - a.length)[0];
}

/** Bir bağlantının ait olduğu sayfanın adı ve ikonu ("/icerik-plani?kart=…" → İçerik Takip). */
export function navItemFor(href: string): NavItem | undefined {
  const items = NAV_SECTIONS.flatMap((s) => s.items);
  const found = activeNavHref(href.split(/[?#]/)[0], items);
  return items.find((i) => i.href === found);
}
