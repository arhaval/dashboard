import { Check } from 'lucide-react';
/**
 * "Bugün ne yaptık" — saatli zaman çizgisi. Biten görevler ve panele girilen
 * işler tek akışta, en yenisi üstte.
 */

import Link from 'next/link';
import type { Task } from '@/constants/tasks';
import { PANEL, PanelHead } from './board-parts';

export interface DoneEvent {
  key: string;
  /** HH:MM (Türkiye) — sıralama ve gösterim. */
  time: string;
  who: string | null;
  text: string;
  href: string;
}

interface Row extends DoneEvent { task: boolean }

function taskTime(t: Task): string {
  return t.done_at
    ? new Date(t.done_at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' })
    : '';
}

export function DoneTimeline({ events, tasks }: { events: DoneEvent[]; tasks: Task[] }) {
  const rows: Row[] = [
    ...tasks.map((t) => ({
      key: `task-${t.id}`, time: taskTime(t), who: t.assignee?.full_name?.split(' ')[0] ?? null,
      text: t.title, href: '/gorevler', task: true,
    })),
    ...events.map((e) => ({ ...e, task: false })),
  ].sort((a, b) => b.time.localeCompare(a.time));

  return (
    <div className={PANEL}>
      <PanelHead title="Bugün ne yaptık" count={rows.length} />
      {rows.length === 0 ? (
        <div className="px-4 py-5">
          <p className="text-sm text-[var(--color-text-secondary)]">Henüz kayıt yok.</p>
          <p className="mt-1 text-xs text-[var(--color-text-muted)]">Panele girilen işler ve biten görevler burada saatiyle görünür.</p>
        </div>
      ) : (
        <ol className="px-4 py-3">
          {rows.map((r, i) => (
            <li key={r.key} className="grid grid-cols-[40px_minmax(0,1fr)]">
              <span className="pt-px text-[11px] tabular-nums text-[var(--color-text-muted)]">{r.time}</span>
              <div className={`relative border-l border-[var(--color-border)] pl-4 ${i === rows.length - 1 ? '' : 'pb-3'}`}>
                <span
                  className={`absolute -left-[4.5px] top-1.5 h-2 w-2 rounded-full ${r.task ? 'bg-[var(--color-success)]' : 'bg-[var(--color-accent)]'}`}
                  aria-hidden
                />
                <Link href={r.href} className="block text-sm hover:underline">
                  {r.task && <Check className="mr-1 inline h-3 w-3 text-[var(--color-success)]" />}
                  {r.who && <span className="font-medium text-[var(--color-text-primary)]">{r.who} </span>}
                  <span className={r.task ? 'text-[var(--color-text-primary)]' : 'text-[var(--color-text-secondary)]'}>{r.text}</span>
                </Link>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
