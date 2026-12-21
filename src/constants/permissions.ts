/**
 * Central page-access permission registry.
 * Single source of truth for "which role can see/reach which page".
 * Stored overrides live in the `role_access` table; when a role has no row,
 * DEFAULT_PAGES applies (preserving the original hardcoded behavior).
 * ADMIN always has full access and is never stored/editable.
 */

import type { UserRole } from '@/types';

export type PageKey =
  | 'dashboard'
  | 'work-items'
  | 'payments'
  | 'finance'
  | 'team'
  | 'sponsors'
  | 'social'
  | 'x-desk'
  | 'content-plan'
  | 'idea-pool'
  | 'content-performance'
  | 'content-engine'
  | 'journal'
  | 'notes'
  | 'visual-studio';

export interface PageDef {
  key: PageKey;
  label: string;
  /** Base route used for URL-level enforcement (longest match wins). */
  route: string;
  group: string;
}

export const PAGE_DEFS: PageDef[] = [
  { key: 'dashboard',           label: 'Ana Sayfa',          route: '/',                  group: 'Genel' },
  { key: 'work-items',          label: 'İş Takibi',          route: '/work-items',        group: 'Yönetim' },
  { key: 'payments',            label: 'Ödemeler',           route: '/payments',          group: 'Yönetim' },
  { key: 'finance',             label: 'Finans',             route: '/finance',           group: 'Yönetim' },
  { key: 'team',                label: 'Ekip',               route: '/team',              group: 'Yönetim' },
  { key: 'sponsors',            label: 'Sponsorluklar',      route: '/sponsorluklar',     group: 'Yönetim' },
  { key: 'social',              label: 'Sosyal Medya',       route: '/social',            group: 'Analitik' },
  // /social/x ayrı anahtar: Sosyal Medya'nın tamamını (aylık rakamlar,
  // hedefler) açmadan yalnız haber masası verilebilsin.
  { key: 'x-desk',              label: 'X Masası',           route: '/social/x',          group: 'Analitik' },
  { key: 'content-plan',        label: 'İçerik Planı',       route: '/icerik-plani',      group: 'Analitik' },
  { key: 'idea-pool',           label: 'Fikir Havuzu',       route: '/fikir-havuzu',      group: 'Analitik' },
  { key: 'content-performance', label: 'İçerik Performansı', route: '/icerik-performansi',group: 'Analitik' },
  { key: 'content-engine',      label: 'İçerik Motoru',      route: '/motor',             group: 'Analitik' },
  { key: 'journal',             label: 'Günlük',             route: '/gunluk',            group: 'Genel' },
  { key: 'notes',               label: 'Notlarım',           route: '/notlar',            group: 'Genel' },
  { key: 'visual-studio',       label: 'Görsel Stüdyosu',    route: '/gorsel-studyosu',   group: 'Yayın' },
];

export const ALL_PAGE_KEYS: PageKey[] = PAGE_DEFS.map((p) => p.key);

/** Editable roles (ADMIN excluded — always full access). */
export const EDITABLE_ROLES: UserRole[] = ['PUBLISHER', 'YOUTUBER', 'EDITOR', 'VOICE', 'GRAFIKER', 'TEAM_MEMBER', 'NEWS'];

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Yönetici',
  PUBLISHER: 'Yayıncı',
  YOUTUBER: 'Youtuber',
  EDITOR: 'Editör',
  VOICE: 'Seslendirmen',
  GRAFIKER: 'Grafiker',
  TEAM_MEMBER: 'Ekip Üyesi',
  NEWS: 'Haber',
};

/**
 * Rol seçim listesi — TEK yer.
 *
 * Üye ekleme, üye düzenleme ve satır içi rol değiştirme, üçü de kendi
 * listesini elle tutuyordu; "Haber" rolü eklenince hiçbirinde görünmedi.
 * Sıra formlardaki sıra: en sık verilenden başlar, yönetici sonda.
 */
export const ROLE_ORDER: UserRole[] = [
  'TEAM_MEMBER',
  'NEWS',
  'PUBLISHER',
  'YOUTUBER',
  'EDITOR',
  'VOICE',
  'GRAFIKER',
  'ADMIN',
];

export const ROLE_OPTIONS: { value: UserRole; label: string }[] = ROLE_ORDER.map((r) => ({
  value: r,
  label: ROLE_LABELS[r],
}));

/** Defaults = the original hardcoded sidebar behavior. */
export const DEFAULT_PAGES: Record<UserRole, PageKey[]> = {
  ADMIN: ALL_PAGE_KEYS,
  PUBLISHER: ['dashboard', 'work-items', 'payments', 'content-plan', 'idea-pool'],
  // 'social'i olan role 'x-desk' de verildi: X Masası ayrı anahtar oldu,
  // yoksa bugün görebilenler göremez hâle gelirdi.
  YOUTUBER:  ['dashboard', 'work-items', 'payments', 'content-plan', 'idea-pool', 'social', 'x-desk'],
  EDITOR:    ['dashboard', 'work-items', 'payments', 'social', 'x-desk', 'content-plan', 'idea-pool'],
  VOICE:     ['dashboard', 'work-items', 'payments', 'social', 'x-desk', 'content-plan', 'idea-pool'],
  GRAFIKER:  ['dashboard', 'work-items', 'payments', 'social', 'x-desk', 'content-plan', 'idea-pool', 'visual-studio'],
  TEAM_MEMBER: ['dashboard', 'work-items', 'payments', 'content-plan', 'idea-pool'],
  // Haber: yalnız ana sayfa, X Masası ve kendi notları.
  NEWS: ['dashboard', 'x-desk', 'notes'],
};

/**
 * Rolün tercih edilen açılış sayfası.
 *
 * Menü sırası (PAGE_DEFS) yetkiye göre açılışı seçmek için yeterli değil:
 * İş Takibi ve Ödemeler, İçerik Takip'ten önce geliyor. Yayıncı/Youtuber'ın
 * günlük işi içerik tarafında, o yüzden onlar için açılış açıkça yazılıyor.
 * Burada yazmayan rol eski kurala düşer: eriştiği ilk sayfa.
 *
 * Yetkisi olmayan bir sayfa buraya yazılsa bile kullanılmaz — yönlendirme yine
 * engele çarpar ve döngü olur.
 */
export const ROLE_LANDING: Partial<Record<UserRole, PageKey>> = {
  // Yayıncı artık kendi dashboard'una (ana sayfa) düşer. Dashboard yetkisi
  // kapalıysa landingPathFor zaten eriştiği ilk sayfaya yönlendirir.
  PUBLISHER: 'dashboard',
  YOUTUBER:  'content-plan',
  EDITOR:    'content-plan',
  VOICE:     'content-plan',
  // Haber rolünün tek işi masa; girişte doğrudan oraya düşsün.
  NEWS:      'x-desk',
};

/**
 * Rolün açılış sayfası: eriştiği ilk sayfanın yolu.
 *
 * Neden gerekli: eskiden erişilemeyen bir sayfa istendiğinde `/` adresine
 * yönlendiriliyordu. Ana sayfası kapalı olan bir rol için bu sonsuz döngü
 * demek — `/` da yasak olduğu için yine `/` deniyor. Artık rolün gerçekten
 * görebildiği ilk sayfaya gidiliyor; tek sayfası olan biri girişte doğrudan
 * o sayfayı görür.
 *
 * Sıra PAGE_DEFS sırası, yani menüdeki sıra. Hiç sayfası olmayan rol için
 * `/` döner (orada "yetkin yok" ekranı gösterilir, döngü olmaz).
 */
export function landingPathFor(allowedPages: PageKey[], role?: UserRole): string {
  // Role özel açılış, yalnızca o sayfaya gerçekten erişebiliyorsa.
  const preferred = role ? ROLE_LANDING[role] : undefined;
  if (preferred && allowedPages.includes(preferred)) {
    const def = PAGE_DEFS.find((p) => p.key === preferred);
    if (def) return def.route;
  }
  if (allowedPages.includes('dashboard')) return '/';
  for (const def of PAGE_DEFS) {
    if (def.key !== 'dashboard' && allowedPages.includes(def.key)) return def.route;
  }
  return '/';
}

/** Map a pathname to the page it belongs to (longest route prefix wins). */
export function pageKeyForPath(pathname: string): PageKey | null {
  const candidates = PAGE_DEFS
    .filter((p) => p.route !== '/')
    .sort((a, b) => b.route.length - a.route.length);
  for (const p of candidates) {
    if (pathname === p.route || pathname.startsWith(`${p.route}/`)) {
      // /team/{id} is a self-accessible profile; the page enforces ownership.
      if (p.key === 'team' && pathname !== '/team') return null;
      return p.key;
    }
  }
  if (pathname === '/') return 'dashboard';
  return null; // unmapped route → not gated by the matrix
}
