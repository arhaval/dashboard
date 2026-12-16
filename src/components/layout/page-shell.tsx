/**
 * PageShell Component
 * Wrapper for all dashboard pages providing consistent structure.
 *
 * Every page MUST be wrapped in PageShell.
 * Tek satır başlık: başlık · açıklama, sağda sayfanın eylemleri + sabit araçlar
 * (arama, bildirim). Altında isteğe bağlı sekmeler; sekmeler gerçek bağlantılardır.
 */

import * as React from 'react';
import { cn } from '@/lib/utils';
import { TopbarTools } from '@/components/layout/topbar-tools';
import { Tabs } from '@/components/ui/tabs';
import type { LucideIcon } from 'lucide-react';
import { PAGE_ACTION_SLOT } from '@/components/layout/page-action';

export interface PageTab {
  label: string;
  href: string;
  icon?: LucideIcon;
  active?: boolean;
}

interface PageShellProps {
  /** Page title displayed in the header */
  title: string;
  /** Optional description next to / below the title */
  description?: string;
  /** Optional icon before the title */
  icon?: LucideIcon;
  /** Optional meta (e.g. "Güncellendi" + avatarlar) shown before actions */
  meta?: React.ReactNode;
  /** Optional action buttons (top right) */
  actions?: React.ReactNode;
  /** Optional tab row under the header */
  tabs?: PageTab[];
  /** Page content */
  children: React.ReactNode;
  /** Additional class names for the content wrapper */
  className?: string;
}

export function PageShell({
  title,
  description,
  icon: Icon,
  meta,
  actions,
  tabs,
  children,
  className,
}: PageShellProps) {
  return (
    <div className="flex min-h-full flex-col">
      <div className="flex flex-col gap-3 px-4 pt-4 sm:px-6 lg:pt-3">
        <div className="flex flex-col gap-3 sm:min-h-[44px] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 md:flex-nowrap">
            {Icon && <Icon className="h-[18px] w-[18px] flex-shrink-0 self-center text-[var(--color-text-secondary)]" />}
            <h1 className="truncate text-lg font-semibold text-[var(--color-text-primary)]">{title}</h1>
            {description && <p className="min-w-0 text-sm text-[var(--color-text-muted)] max-md:w-full md:truncate">{description}</p>}
          </div>

          <div className="flex flex-shrink-0 flex-wrap items-center gap-2">
            {meta}
            <TopbarTools />
            {actions}
            {/* PageAction buraya çizer */}
            <div id={PAGE_ACTION_SLOT} className="contents" />
          </div>
        </div>

        {tabs && tabs.length > 0 && (
          <Tabs items={tabs.map((t) => ({ key: t.href, label: t.label, icon: t.icon, href: t.href, active: t.active }))} />
        )}
      </div>

      <div className={cn('flex-1 p-4 sm:px-6 sm:pb-6', className)}>{children}</div>
    </div>
  );
}
