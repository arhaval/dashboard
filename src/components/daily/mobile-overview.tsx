/**
 * Genel bakış — telefon özeti (ana ekran uygulaması).
 * Masaüstündeki "Bugün" panosunun taranabilir hâli: yazı yığını yerine
 * büyük sayılı kartlar, kısa satırlar, renk yalnız durum anlatırken.
 * Sıra: dünün notu uyarısı → bekleyenler → ayın parası → bu hafta →
 * yapılabilir → içerik hattı → bugün yapılanlar. Ayrıntılar (plan, görev,
 * günün notu, hedefler) altta "Plan, not ve hedefler" bölümünde.
 * Yalnız lg altında görünür; veri TodayBoard ile aynı kaynaktan gelir.
 */

import Link from 'next/link';
import { ChevronRight, ListChecks, type LucideIcon } from 'lucide-react';
import { Section } from '@/components/ui/section';
import { Panel } from '@/components/ui/panel';
import { StatCard, type StatCardStatus } from '@/components/ui/stat-card';
import { cn, formatCurrencyWhole } from '@/lib/utils';
import type { OpsItem, OpsTone } from '@/lib/daily-ops';
import { planSourceKey } from '@/lib/day-journal';
import type { WorkloadItem } from '@/components/dashboard/widgets';
import type { TodayBoardProps } from './today-board';
import { CompactOpsRow, opsIcon } from './ops-compact';
import { MatchSuggestions } from './match-suggestions';
import { DoneTimeline } from './done-timeline';

const STATUS_BY_TONE: Record<OpsTone, StatCardStatus | undefined> = { LATE: 'error', WARN: 'warning', OK: undefined };

/** İçerik hattı aşamaları sakin gri tonlarla; yalnız "hazır" vurgulu. */
const STAGE_TONES = [
  'var(--color-border-hover)',
  'var(--color-text-muted)',
  'var(--color-text-secondary)',
  'var(--color-accent-light)',
];

const weekdayShort = new Intl.DateTimeFormat('tr-TR', { weekday: 'short', timeZone: 'UTC' });
const dayOfMonth = (iso: string) => Number(iso.slice(8, 10));

interface Tile {
  key: string;
  label: string;
  value: string;
  note: string | null;
  href: string;
  icon: LucideIcon;
  status?: StatCardStatus;
}

function tilesOf(p: TodayBoardProps): Tile[] {
  const fromOps = p.mustDo
    .filter((m): m is OpsItem & { stat: NonNullable<OpsItem['stat']> } => Boolean(m.stat))
    .map((m) => ({
      key: m.key, label: m.stat.label, value: m.stat.value, note: m.stat.note ?? m.detail,
      href: m.href, icon: opsIcon(m.key), status: STATUS_BY_TONE[m.tone],
    }));
  // Açık iş: akşamdan kalan plan (görev verilmemiş) + bugün biten/geciken görevler.
  const planOpen = p.plan.filter((x) => !x.done && !p.openTaskSources[planSourceKey(x.text)]).length;
  const open = planOpen + p.dueTasks.length;
  const done = p.plan.filter((x) => x.done).length + p.doneTasks.length;
  return [
    ...fromOps,
    { key: 'OPEN_WORK', label: 'Açık iş', value: String(open), note: done ? `${done} tanesi bitti` : 'plan ve görevler', href: '/gorevler', icon: ListChecks },
  ];
}

export function MobileOverview({ board: p, pipeline, activeCount }: {
  board: TodayBoardProps;
  pipeline: WorkloadItem[];
  activeCount: number;
}) {
  const tiles = tilesOf(p);
  const urgentRows = p.mustDo.filter((m) => !m.stat);
  const pipelineTotal = pipeline.reduce((s, i) => s + i.count, 0);

  return (
    <div className="lg:hidden">
      <p className="mb-4 text-sm text-[var(--color-text-muted)]">{p.todayLabel}</p>

      {!p.reportsMissing && p.streak.missedYesterday && (
        <Link
          href={`/gunluk?gun=${p.yesterday.date}`}
          className="mb-8 flex items-center gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-4 py-3 text-sm"
        >
          <span className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-[var(--color-warning)]" aria-hidden />
          <span className="flex-1 text-[var(--color-text-secondary)]">Dünün notu yazılmadı</span>
          <span className="font-medium text-[var(--color-text-primary)]">Yaz</span>
          <ChevronRight className="h-4 w-4 text-[var(--color-text-muted)]" />
        </Link>
      )}

      <Section title="Bekleyenler">
        <div className="grid grid-cols-2 gap-2">
          {tiles.map((t) => (
            <StatCard key={t.key} title={t.label} value={t.value} description={t.note ?? undefined}
              icon={t.icon} color="neutral" status={t.status} href={t.href} className="min-w-0" />
          ))}
        </div>
        {urgentRows.length > 0 && (
          <Panel className="mt-2">
            <ul className="divide-y divide-[var(--color-border)]">
              {urgentRows.map((m) => <CompactOpsRow key={m.key} item={m} />)}
            </ul>
          </Panel>
        )}
      </Section>

      <Section title={p.money.monthLabel} action={{ label: 'Finans', href: '/finance' }}>
        <Panel className="grid grid-cols-3 divide-x divide-[var(--color-border)]">
          {[
            { label: 'Net', value: p.money.net, tone: p.money.net >= 0 ? 'text-[var(--color-success)]' : 'text-[var(--color-error)]' },
            { label: 'Bize borçlu', value: p.money.receivable, tone: 'text-[var(--color-text-primary)]' },
            { label: 'Borcumuz', value: p.money.payable, tone: 'text-[var(--color-text-primary)]' },
          ].map((x) => (
            <div key={x.label} className="min-w-0 px-3 py-3">
              <p className="truncate text-xs text-[var(--color-text-muted)]">{x.label}</p>
              <p className={cn('text-mono mt-1.5 truncate text-[15px] font-medium tabular-nums', x.tone)}>{formatCurrencyWhole(x.value)}</p>
            </div>
          ))}
        </Panel>
      </Section>

      <Section title="Bu hafta" action={{ label: 'Planla', href: '/work-items/planla' }}>
        <ol className="grid grid-cols-7 gap-1">
          {p.week.days.map((d) => {
            const isToday = d.date === p.today;
            const hasStream = d.items.some((i) => i.kind === 'STREAM');
            return (
              <li key={d.date}
                className={cn(
                  'flex h-[60px] flex-col items-center justify-center gap-1 rounded-[var(--radius-md)]',
                  isToday ? 'border border-[var(--color-border-hover)] bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)]' : 'text-[var(--color-text-secondary)]'
                )}>
                <span className="text-[11px] text-[var(--color-text-muted)]">{weekdayShort.format(new Date(`${d.date}T00:00:00Z`))}</span>
                <span className="text-mono text-[15px] font-medium tabular-nums">{dayOfMonth(d.date)}</span>
                <span className={cn('h-1 w-1 rounded-full', hasStream ? 'bg-[var(--color-accent-light)]' : d.items.length ? 'bg-[var(--color-text-muted)]' : 'bg-transparent')} aria-hidden />
              </li>
            );
          })}
        </ol>
      </Section>

      <Section title="Yapılabilir">
        <Panel>
          <ul className="divide-y divide-[var(--color-border)]">
            {p.canDo.map((m) => <CompactOpsRow key={m.key} item={m} />)}
            <MatchSuggestions users={p.users} today={p.today} openTasks={p.openTaskSources} compact />
          </ul>
        </Panel>
      </Section>

      <Section title="İçerik hattı" action={{ label: `${activeCount} aktif`, href: '/icerik-plani' }}>
        <Panel className="p-4">
          <div className="flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-[var(--color-surface-sunken)]" aria-hidden>
            {pipelineTotal > 0 && pipeline.map((s, i) => s.count > 0 && (
              <span key={s.label} className="h-full" style={{ flexGrow: s.count, backgroundColor: STAGE_TONES[i % STAGE_TONES.length] }} />
            ))}
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2">
            {pipeline.map((s) => (
              <div key={s.label} className="min-w-0">
                <p className="text-mono text-[15px] font-medium tabular-nums text-[var(--color-text-primary)]">{s.count}</p>
                <p className="truncate text-xs text-[var(--color-text-muted)]">{s.label}</p>
              </div>
            ))}
          </div>
        </Panel>
      </Section>

      <div className="mb-8">
        <DoneTimeline events={p.doneEvents} tasks={p.doneTasks} />
      </div>
    </div>
  );
}
