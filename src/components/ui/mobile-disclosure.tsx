'use client';

/**
 * Telefonda katlanan, masaüstünde hep açık bölüm.
 * Telefon ekranında özet üstte durur; ayrıntı (formlar, uzun listeler) bu
 * düğmeyle açılır. İçerik tek kopyadır: masaüstünde düğme yoktur, içerik
 * olduğu gibi görünür (lg kırılımı mobil kabukla aynı).
 */

import * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface MobileDisclosureProps {
  /** Düğme yazısı: "Plan, not ve hedefler" */
  label: string;
  /** Düğmenin sağındaki kısa ipucu */
  hint?: string;
  children: React.ReactNode;
  className?: string;
}

export function MobileDisclosure({ label, hint, children, className }: MobileDisclosureProps) {
  const [open, setOpen] = React.useState(false);
  const id = React.useId();

  return (
    <div className={className}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-4 py-3 text-left lg:hidden"
      >
        <span className="text-sm font-medium text-[var(--color-text-primary)]">{label}</span>
        <span className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
          {hint}
          <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
        </span>
      </button>
      <div id={id} className={cn(open ? 'mt-4 block' : 'hidden', 'lg:mt-0 lg:block')}>
        {children}
      </div>
    </div>
  );
}
