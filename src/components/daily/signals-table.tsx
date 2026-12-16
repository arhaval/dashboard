'use client';

/**
 * "Dikkat isteyenler" — sistemin gördüğü işler tek tabloda: önce geciken, sonra
 * uyarı, sonra fırsat. Satır işin yapıldığı sayfaya gider; ekibe verilebilecek
 * satırdaki + görev penceresini dolu açar.
 *
 * Maç günü postu önerileri arhaval.com'dan TARAYICIDAN okunur (sunucu isteği
 * Vercel Firewall'a takılıyor; bkz. services/gorsel-mac.service.ts), bu yüzden
 * sunucu listesine burada eklenir.
 */

import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { buttonClass } from '@/components/ui/button';
import { navItemFor } from '@/components/layout/nav-config';
import { SectionHead } from '@/components/dashboard/widgets';
import { useYaklasanMaclar } from '@/hooks/use-yaklasan-maclar';
import { gunEtiketi } from '@/lib/gorsel/arhaval-mac';
import type { OpsItem, OpsTone } from '@/lib/daily-ops';
import type { AssignableUser } from '@/components/tasks/task-form';
import { NewTaskButton } from './new-task-button';

/** Listede en fazla kaç maç önerilir. */
const MAX_MATCHES = 3;

const TONE: Record<OpsTone, { label: string; tone: BadgeTone; order: number }> = {
  LATE: { label: 'Yüksek', tone: 'error', order: 0 },
  WARN: { label: 'Orta', tone: 'warning', order: 1 },
  OK: { label: 'Düşük', tone: 'success', order: 2 },
};

const COLS = 'md:grid md:grid-cols-[minmax(0,2.2fr)_minmax(0,1.1fr)_minmax(0,0.7fr)_minmax(0,1fr)_32px] md:items-center md:gap-4';

type OpenTasks = Record<string, { assigneeName: string; dueDate: string }>;

function matchItems(maclar: ReturnType<typeof useYaklasanMaclar>['maclar'], openTasks: OpenTasks): OpsItem[] {
  // Kadro fotoğrafı eksik maçın postu çizilemez; öneri listesini kirletmesin
  // (Görsel Stüdyosu'nda nedeniyle birlikte yine görünür).
  return maclar.filter((m) => m.engeller.length === 0).slice(0, MAX_MATCHES).map((m) => {
    const sourceKey = `match:${m.id}:post`;
    const title = `Maç günü postu: ${m.takimAd} – ${m.rakipAd}`;
    const when = m.baslangic ? `${gunEtiketi(m.baslangic)}${m.saat ? ` ${m.saat}` : ''}` : 'Saat belli değil';
    return {
      key: `MATCH_${m.id}`, title, tone: 'OK', href: '/gorsel-studyosu',
      detail: `${when}${m.turnuvaSatiri ? ` · ${m.turnuvaSatiri}` : ''}`,
      assign: { title, href: '/gorsel-studyosu', suggestedAssigneeId: null, sourceKey },
      taskOpen: openTasks[sourceKey],
    };
  });
}

function SignalRow({ item, users, today, canAssign }: { item: OpsItem; users: AssignableUser[]; today: string; canAssign: boolean }) {
  const page = navItemFor(item.href);
  const Icon = page?.icon;
  const t = TONE[item.tone];
  return (
    <li className={cn('relative px-4 py-3 transition-colors odd:bg-[var(--color-table-row-even)] hover:bg-white/[0.04]', COLS)}>
      <Link href={item.href} className="block min-w-0 max-md:pr-12">
        <span className="block text-sm text-[var(--color-text-primary)]">{item.title}</span>
        {item.detail && <span className="mt-0.5 block text-xs text-[var(--color-text-muted)]">{item.detail}</span>}
      </Link>
      <div className="max-md:mt-2 max-md:flex max-md:flex-wrap max-md:items-center max-md:gap-2 md:contents">
        <span className="flex items-center gap-2 text-sm text-[var(--color-text-primary)] max-md:order-2 max-md:text-xs max-md:text-[var(--color-text-secondary)]">
          {Icon && <Icon className="h-4 w-4 flex-shrink-0 text-[var(--color-text-secondary)]" />} {page?.label ?? 'Panel'}
        </span>
        <span className="max-md:order-1"><Badge tone={t.tone}>{t.label}</Badge></span>
        <span className="truncate text-xs text-[var(--color-text-muted)] max-md:order-3">
          {item.taskOpen ? `${item.taskOpen.assigneeName} · ${item.taskOpen.dueDate.slice(8, 10)}.${item.taskOpen.dueDate.slice(5, 7)}` : item.assign ? 'Kimseye verilmedi' : 'Sende'}
        </span>
      </div>
      <span className="max-md:absolute max-md:right-4 max-md:top-3">
        {item.assign && !item.taskOpen && canAssign ? (
          <NewTaskButton compact users={users} today={today} defaults={{
            title: item.assign.title, assigneeId: item.assign.suggestedAssigneeId, href: item.assign.href, sourceKey: item.assign.sourceKey,
          }} />
        ) : (
          <Link href={item.href} title="Sayfaya git" aria-label={`${item.title}: sayfaya git`} className={buttonClass({ size: 'icon-sm' })}>
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        )}
      </span>
    </li>
  );
}

export function SignalsTable({ items, users, today, openTasks, canAssign }: {
  items: OpsItem[];
  users: AssignableUser[];
  today: string;
  /** source_key → açık görev (aynı iş için ikinci görev açılmasın). */
  openTasks: OpenTasks;
  /** Görev tablosu hazır mı; değilse + yerine sayfaya gitme düğmesi durur. */
  canAssign: boolean;
}) {
  const { maclar, yukleniyor, hata } = useYaklasanMaclar();
  const rows = [...items, ...matchItems(maclar, openTasks)].sort((a, b) => TONE[a.tone].order - TONE[b.tone].order);

  return (
    <section>
      <SectionHead title="Dikkat isteyenler" chip={`${rows.length} konu`} action={{ label: 'Tüm görevler', href: '/gorevler' }} />
      <div className="surface-card overflow-hidden">
        <div className={cn('hidden px-4 py-3.5 text-xs text-[var(--color-text-muted)]', COLS)}>
          <span>Konu</span><span>Sayfa</span><span>Önem</span><span>Görev</span><span />
        </div>
        {rows.length > 0 && <ul>{rows.map((i) => <SignalRow key={i.key} item={i} users={users} today={today} canAssign={canAssign} />)}</ul>}
        {rows.length === 0 && !yukleniyor && <p className="px-4 pb-5 text-sm text-[var(--color-text-muted)] max-md:pt-5">Şu an dikkat isteyen bir şey yok.</p>}
        {yukleniyor && <p className="px-4 py-3 text-xs text-[var(--color-text-muted)]">Yaklaşan maçlar okunuyor…</p>}
        {hata && <p className="px-4 py-3 text-xs text-[var(--color-text-muted)]">Maç listesi okunamadı: {hata}</p>}
      </div>
    </section>
  );
}
