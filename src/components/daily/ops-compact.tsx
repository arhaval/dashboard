/**
 * Önerinin telefon satırı: ikon · kısa başlık · tek satır ayrıntı · ok.
 * Satırın tamamı işin yapıldığı sayfaya gider (görev verme masaüstünde ve
 * "Plan, not ve hedefler" bölümünde).
 */

import { createElement } from 'react';
import Link from 'next/link';
import {
  AlertCircle, CheckCircle2, ChevronRight, Circle, Clock, FileText, Image as ImageIcon,
  Lightbulb, Mic, Scissors, Video, Wallet, type LucideIcon,
} from 'lucide-react';
import type { OpsItem } from '@/lib/daily-ops';

/** Öneri anahtarının ön eki → ikon (daily-ops.ts'teki key'ler). */
const ICON_BY_PREFIX: [string, LucideIcon][] = [
  ['APPROVE', Clock],
  ['PAY', Wallet],
  ['SPONSOR', AlertCircle],
  ['STREAM', Video],
  ['PLAN_STREAMS', Video],
  ['STUCK', FileText],
  ['DUE', FileText],
  ['READY', CheckCircle2],
  ['VOICE', Mic],
  ['EDIT', Scissors],
  ['PIPELINE', Lightbulb],
  ['MATCH', ImageIcon],
];

export function opsIcon(key: string): LucideIcon {
  return ICON_BY_PREFIX.find(([prefix]) => key.startsWith(prefix))?.[1] ?? Circle;
}

export function CompactOpsRow({ item }: { item: OpsItem }) {
  const sub = item.taskOpen
    ? `Görevde: ${item.taskOpen.assigneeName}`
    : item.short ? item.title : item.detail;

  return (
    <li>
      <Link href={item.href} className="flex items-center gap-3 px-4 py-3">
        <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-bg-tertiary)] text-[var(--color-text-secondary)]">
          {createElement(opsIcon(item.key), { className: 'h-4 w-4' })}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-[var(--color-text-primary)]">{item.short ?? item.title}</span>
          {sub && <span className="block truncate text-xs text-[var(--color-text-muted)]">{sub}</span>}
        </span>
        <ChevronRight className="h-4 w-4 flex-shrink-0 text-[var(--color-border-hover)]" />
      </Link>
    </li>
  );
}
