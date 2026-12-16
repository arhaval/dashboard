/**
 * Bir konunun sayfaları menüde tek satırdır, aralarında bu sekmelerle geçilir.
 * Menüdeki karşılığı: nav-config'te `hub` alanı.
 */
export const MONEY_TABS = [
  { href: '/finance', label: 'Finans' },
  { href: '/payments', label: 'Ödemeler' },
  { href: '/sponsorluklar', label: 'Sponsorluklar' },
  { href: '/ekstra-isler', label: 'Ekstra İşler' },
  { href: '/ucretler', label: 'Ücretler' },
];

export const TEAM_TABS = [
  { href: '/team', label: 'Ekip' },
  { href: '/ayarlar/yetkiler', label: 'Roller & Yetkiler' },
];

export const REPORT_TABS = [
  { href: '/reports', label: 'Aylık Rapor', exact: true },
  { href: '/reports/weekly', label: 'Haftalık Rapor' },
];
