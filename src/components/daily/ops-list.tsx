'use client';

/**
 * Öneri listesi ("Bugün yapmalıyız" / "Ne yapabiliriz").
 * Her satır işin yapıldığı yere gider; ekibe verilebilecek satırda
 * "Görev ver" düğmesi formu satırın altında açar.
 */

import * as React from 'react';
import Link from 'next/link';
import { ArrowUpRight, UserPlus } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { OpsItem, OpsTone } from '@/lib/daily-ops';
import { TaskForm, type AssignableUser } from '@/components/tasks/task-form';
import { RowIndex } from '@/components/ui/row-index';

const DOT: Record<OpsTone, string> = {
  LATE: 'bg-[var(--color-error)]',
  WARN: 'bg-[var(--color-warning)]',
  OK: 'bg-[var(--color-text-muted)]',
};

/** Numaralı listede nokta yerine numara renklenir — satır başında tek işaret kalsın. */
const INDEX_TONE: Record<OpsTone, string> = {
  LATE: 'text-[var(--color-error)]',
  WARN: 'text-[var(--color-warning)]',
  OK: 'text-[var(--color-text-muted)]',
};

export function OpsRow({
  item,
  users,
  today,
  index,
}: {
  item: OpsItem;
  users: AssignableUser[];
  today: string;
  index?: number;
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <li className="px-4 py-3 transition-colors hover:bg-[var(--color-surface-sunken)]">
      <div className="flex items-start gap-3">
        {index != null
          ? <RowIndex n={index} toneClass={INDEX_TONE[item.tone]} />
          : <span className={cn('mt-1.5 h-2 w-2 flex-shrink-0 rounded-full', DOT[item.tone])} aria-hidden />}
        <Link href={item.href} className="group min-w-0 flex-1">
          <p className="text-sm text-[var(--color-text-primary)] group-hover:underline">{item.title}</p>
          {(item.detail || item.taskOpen) && (
            <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
              {item.taskOpen ? (
                <span className="text-[var(--color-accent-light)]">
                  Görevde: {item.taskOpen.assigneeName} · {item.taskOpen.dueDate.slice(8, 10)}.{item.taskOpen.dueDate.slice(5, 7)}
                </span>
              ) : (
                item.detail
              )}
            </p>
          )}
        </Link>
        {item.assign && !item.taskOpen ? (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            title="Bu işi ekipten birine görev olarak ver"
            className="inline-flex h-7 flex-shrink-0 items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2 text-xs text-[var(--color-text-secondary)] hover:border-[var(--color-border-hover)] hover:text-[var(--color-text-primary)]"
          >
            <UserPlus className="h-3.5 w-3.5" /> Görev ver
          </button>
        ) : (
          <Link href={item.href} title="Sayfaya git" aria-label="Sayfaya git"
            className="mt-0.5 flex-shrink-0 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]">
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        )}
      </div>
      {open && item.assign && (
        <div className="mt-3 pl-5">
          <TaskForm
            users={users}
            today={today}
            defaults={{
              title: item.assign.title,
              assigneeId: item.assign.suggestedAssigneeId,
              href: item.assign.href,
              sourceKey: item.assign.sourceKey,
            }}
            onDone={() => setOpen(false)}
            onCancel={() => setOpen(false)}
          />
        </div>
      )}
    </li>
  );
}

export function OpsList({
  items,
  users,
  today,
  emptyText,
  children,
  startAt,
}: {
  items: OpsItem[];
  users: AssignableUser[];
  today: string;
  emptyText: string;
  /** Listenin sonuna eklenen satırlar (ör. tarayıcıdan okunan maçlar). */
  children?: React.ReactNode;
  /** Verilirse satırlar bu sayıdan başlayarak numaralanır. */
  startAt?: number;
}) {
  if (!items.length && !children) {
    if (!emptyText) return null;
    return <p className="px-4 py-5 text-sm text-[var(--color-text-muted)]">{emptyText}</p>;
  }
  return (
    <ul className="divide-y divide-[var(--color-border)]">
      {items.map((it, i) => (
        <OpsRow key={it.key} item={it} users={users} today={today} index={startAt == null ? undefined : startAt + i} />
      ))}
      {children}
    </ul>
  );
}
