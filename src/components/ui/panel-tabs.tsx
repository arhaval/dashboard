'use client';

/**
 * PanelTabs + TabPanel — aynı sayfada panel değiştiren GERÇEK sekmeler (WAI-ARIA tabs).
 *
 *  - role=tablist / tab / tabpanel, aria-selected, aria-controls
 *  - Klavye: ← → sekmeler arasında gezer ve açar, Home / End ilk / son sekme;
 *    tek sekme durağı (yalnız seçili sekme Tab ile odaklanır)
 *  - Görünüm ui/tabs.tsx'teki Tabs ile birebir aynı (aynı sınıflar oradan gelir)
 *
 * Sayfalar arası gezinme için Tabs / LinkTabs kullanılır; bu bileşen URL değiştirmez.
 */

import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { TAB_SATIRI, TabAltCizgi, TabInner, tabSinifi } from './tabs';

export interface PanelTabItem {
  key: string;
  label: string;
  icon?: LucideIcon;
  count?: number;
}

interface PanelTabsProps {
  items: PanelTabItem[];
  value: string;
  onChange: (key: string) => void;
  /** Sekme ve panel kimliklerinin öneki; sayfada tekil olmalı. */
  idPrefix: string;
  /** Ekran okuyucu için sekme grubunun adı. */
  label: string;
  className?: string;
}

const sekmeId = (onek: string, key: string) => `${onek}-sekme-${key}`;
const panelId = (onek: string, key: string) => `${onek}-panel-${key}`;

/** Aynı sayfada panel değiştiren sekmeler. Ok tuşları sekmeyi hem odaklar hem açar. */
export function PanelTabs({ items, value, onChange, idPrefix, label, className }: PanelTabsProps) {
  const dugmeler = useRef<(HTMLButtonElement | null)[]>([]);

  const tus = (e: KeyboardEvent<HTMLDivElement>) => {
    const simdiki = items.findIndex((i) => i.key === value);
    const hedef = { ArrowRight: simdiki + 1, ArrowLeft: simdiki - 1, Home: 0, End: items.length - 1 }[e.key];
    if (hedef === undefined) return;
    e.preventDefault();
    const i = (hedef + items.length) % items.length;
    onChange(items[i].key);
    dugmeler.current[i]?.focus();
  };

  return (
    <div role="tablist" aria-label={label} aria-orientation="horizontal" className={cn(TAB_SATIRI, className)} onKeyDown={tus}>
      {items.map((item, i) => {
        const active = item.key === value;
        return (
          <button
            key={item.key}
            ref={(el) => { dugmeler.current[i] = el; }}
            type="button"
            role="tab"
            id={sekmeId(idPrefix, item.key)}
            aria-selected={active}
            aria-controls={panelId(idPrefix, item.key)}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(item.key)}
            className={tabSinifi(active)}
          >
            <TabInner item={item} />
            {active && <TabAltCizgi />}
          </button>
        );
      })}
    </div>
  );
}

interface TabPanelProps {
  idPrefix: string;
  tabKey: string;
  children: ReactNode;
  /** Seçili değilse true. Panel DOM'da kalır, durumu (form, yüklenen dosya) kaybolmaz. */
  hidden?: boolean;
  className?: string;
}

/** PanelTabs'ın paneli. Seçili olmayan paneli `hidden` ile gizle ya da hiç çizme. */
export function TabPanel({ idPrefix, tabKey, children, hidden, className }: TabPanelProps) {
  return (
    <div
      role="tabpanel"
      id={panelId(idPrefix, tabKey)}
      aria-labelledby={sekmeId(idPrefix, tabKey)}
      hidden={hidden}
      tabIndex={0}
      className={cn('focus-visible:outline-none', className)}
    >
      {children}
    </div>
  );
}
