/**
 * Navigation config — tek kaynak.
 * Sidebar, ikon şeridi ve ⌘K arama aynı listeyi kullanır; görünürlük
 * kuralı (rol + yetki matrisi) da burada tek yerde.
 */

import {
  LayoutDashboard, Users, FileText, CreditCard, PiggyBank, BarChart3,
  ClipboardList, PlayCircle, Handshake, Lightbulb, ShieldCheck,
  Sparkles, NotebookPen, Wallet, Building2, Coins, Palette, ListChecks, type LucideIcon,
} from 'lucide-react';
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
  /**
   * Bu sayfa başka bir sayfanın sekmesidir (constants/hub-tabs): o sayfayı gören
   * rolde menüde ayrı satır olmaz, yalnız aramada çıkar.
   */
  hub?: string;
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
 * Menü konuya göredir: her konu tek satır, alt sayfaları sekme. Yalnız İçerik
 * grup olarak açılır; oradaki sayfalar ayrı işlerdir, birbirinin sekmesi değil.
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
      { label: 'Notlarım', href: '/notlar', icon: NotebookPen, perm: 'notes' },
    ],
  },
  {
    label: 'İçerik',
    icon: ClipboardList,
    items: [
      { label: 'İçerik Takip', href: '/icerik-plani', icon: ClipboardList, perm: 'content-plan' },
      { label: 'Fikir Havuzu', href: '/fikir-havuzu', icon: Lightbulb, perm: 'idea-pool' },
      { label: 'İçerik Motoru', href: '/motor', icon: Sparkles, perm: 'content-engine' },
      { label: 'Görsel Stüdyosu', href: '/gorsel-studyosu', icon: Palette, perm: 'visual-studio' },
      { label: 'İçerik Performansı', href: '/icerik-performansi', icon: PlayCircle, perm: 'content-performance' },
    ],
  },
  {
    label: 'Yönetim',
    icon: Wallet,
    main: true,
    items: [
      { label: tr.nav.social, href: '/social', icon: BarChart3, perm: 'social' },
      { label: 'X Masası', href: '/social/x', icon: BarChart3, perm: 'x-desk', hub: '/social' },
      {
        label: tr.nav.workItems, href: '/work-items', icon: FileText, perm: 'work-items',
        roleLabels: { PUBLISHER: 'Yayınlarım', EDITOR: 'İşlerim', VOICE: 'İşlerim' },
      },
      { label: tr.nav.finance, href: '/finance', icon: PiggyBank, perm: 'finance' },
      {
        label: tr.nav.payments, href: '/payments', icon: CreditCard, perm: 'payments', hub: '/finance',
        roleLabels: { PUBLISHER: 'Ödemelerim', EDITOR: 'Ödemelerim', VOICE: 'Ödemelerim' },
      },
      { label: 'Sponsorluklar', href: '/sponsorluklar', icon: Handshake, perm: 'sponsors', hub: '/finance' },
      { label: 'Ekstra İşler', href: '/ekstra-isler', icon: Building2, adminOnly: true, hub: '/finance' },
      { label: 'Ücretler', href: '/ucretler', icon: Coins, adminOnly: true, hub: '/finance' },
      { label: 'Ücretlerim', href: '/ucretlerim', icon: Coins, memberOnly: true },
      { label: tr.nav.team, href: '/team', icon: Users, perm: 'team' },
      { label: 'Roller & Yetkiler', href: '/ayarlar/yetkiler', icon: ShieldCheck, adminOnly: true, hub: '/team' },
    ],
  },
];

/** Rol + yetki matrisine göre görünür mü? (tek kural) */
export function canSeeItem(item: NavItem, role: string, allowedPages: string[] = []): boolean {
  if (item.adminOnly) return role === 'ADMIN';
  if (item.memberOnly) return role !== 'ADMIN';
  if (item.perm) return role === 'ADMIN' || allowedPages.includes(item.perm);
  return true;
}

/** Rolün açabildiği bütün sayfalar, sekmeler dahil (arama bunu kullanır). */
export function visiblePages(role: string, allowedPages: string[] = []) {
  return pageSections(role, allowedPages).flatMap((s) => s.items.map((i) => ({ ...i, section: s.label })));
}

/** Menüde görünen bölümler: sekme olan sayfalar, ana sayfası görünüyorsa çıkarılır. */
export function visibleSections(role: string, allowedPages: string[] = []) {
  const sections = pageSections(role, allowedPages);
  const open = new Set(sections.flatMap((s) => s.items.map((i) => i.href)));
  return sections
    .map((s) => ({ ...s, items: s.items.filter((i) => !i.hub || !open.has(i.hub)) }))
    .filter((s) => s.items.length > 0);
}

function pageSections(role: string, allowedPages: string[] = []) {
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

/** Açık sayfanın menüdeki karşılığı: en uzun eşleşen adres ("/ayarlar/yetkiler", "/" değil). */
export function activeNavHref(pathname: string, items: Pick<NavItem, 'href'>[]): string | undefined {
  return items
    .map((i) => i.href)
    .filter((h) => isActivePath(pathname, h))
    .sort((a, b) => b.length - a.length)[0];
}

/** Menüde yanacak satır: sekme sayfalarında bağlı olduğu ana sayfa. */
export function activeMenuHref(pathname: string, role: string, allowedPages: string[] = []): string | undefined {
  const pages = visiblePages(role, allowedPages);
  const href = activeNavHref(pathname, pages);
  const hub = pages.find((p) => p.href === href)?.hub;
  return hub && pages.some((p) => p.href === hub) ? hub : href;
}

/** Bir bağlantının ait olduğu sayfanın adı ve ikonu ("/icerik-plani?kart=…" → İçerik Takip). */
export function navItemFor(href: string): NavItem | undefined {
  const items = NAV_SECTIONS.flatMap((s) => s.items);
  const found = activeNavHref(href.split(/[?#]/)[0], items);
  return items.find((i) => i.href === found);
}
