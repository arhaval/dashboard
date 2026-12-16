/**
 * PageShell Component
 * Wrapper for all dashboard pages providing consistent structure.
 *
 * Every page MUST be wrapped in PageShell.
 * Tek satır başlık: başlık · açıklama, sağda sayfanın eylemleri + sabit araçlar
 * (arama, bildirim). Altında isteğe bağlı sekmeler; sekmeler gerçek bağlantılardır.
 */

import * as React from 'react';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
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
  /** Ayrıntı sayfasında bir üst liste: başlığın solunda "‹ Geri |" */
  back?: { href: string; label?: string };
  /** Başlığın solundaki küçük görsel (kişi avatarı, logo) */
  leading?: React.ReactNode;
  /** Optional description next to / below the title */
  description?: string;
  /** Başlığın yanında küçük durum hapı: ● veri güncel */
  status?: { label: string; tone: 'success' | 'warning' | 'error'; title?: string };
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
  back,
  leading,
  description,
  status,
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
            {back && (
              <Link href={back.href} className="flex flex-shrink-0 items-center gap-1 self-center border-r border-[var(--color-border-hover)] pr-3 text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">
                <ChevronLeft className="h-4 w-4" /> {back.label ?? 'Geri'}
              </Link>
            )}
            {leading && <span className="flex-shrink-0 self-center">{leading}</span>}
            <h1 className="truncate text-xl font-medium text-[var(--color-text-primary)]">{title}</h1>
            {description && <p className="min-w-0 text-sm text-[var(--color-text-muted)] max-md:w-full md:truncate"><span className="mr-2.5 max-md:hidden" aria-hidden>·</span>{description}</p>}
            {status && (
              <span title={status.title} className="inline-flex flex-shrink-0 items-center gap-1.5 self-center rounded-full bg-[var(--color-bg-tertiary)] px-2.5 py-0.5 text-xs text-[var(--color-text-primary)]">
                <i className="h-1.5 w-1.5 rounded-full" style={{ background: `var(--color-${status.tone})` }} aria-hidden /> {status.label}
              </span>
            )}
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
