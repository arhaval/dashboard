/**
 * Admin Dashboard — günlük çalışma ekranı.
 * Planlama önce: Bugün (plan · görev · yapmalıyız / yapabiliriz / yaptık) ·
 * Bu hafta (7 gün) · günün notu · ritim · para · içerik hattı.
 * İşler ve maliyet en altta, kapalı bölümde (kendi sayfaları var).
 */

import { ChevronDown } from 'lucide-react';
import { PageShell } from '@/components/layout/page-shell';
import { DataFreshnessStrip } from '@/components/dashboard/data-freshness-strip';
import { ProductionPanel } from '@/components/dashboard/production-panel';
import { IncomePanel } from '@/components/dashboard/income-panel';
import { BalancePanel } from '@/components/dashboard/balance-panel';
import { NewTaskButton } from '@/components/daily/new-task-button';
import { KpiRow, type FinancePoint } from '@/components/dashboard/kpi-row';
import type { DataFreshnessReport } from '@/services/data-freshness.service';
import { formatCurrency, getWorkTypeLabel } from '@/lib/utils';
import type { WorkItem, User, WeeklyGoalProgress, ContentPlan } from '@/types';
import type { DaySchedule } from '@/services/weekly-schedule.utils';
import { STAGES, voicePending } from '@/lib/content-board';
import type { ContentQueueItem } from './icerik-plani/content-queue.constants';
import { WorkloadStrip, BarsChart } from '@/components/dashboard/widgets';
import { ActivityFeed, type ActivityEvent } from './activity-feed';
import { TodayBoard, type TodayBoardProps } from '@/components/daily/today-board';
import { GrowthGoals } from '@/components/daily/growth-goals';
import type { GrowthGoalsView } from '@/services/growth-goal.service';
import { TR_MONTHS, todayStr, relPast, initialsOf } from '@/components/dashboard/utils';

interface MonthlyFinanceStats { totalIncome: number; totalExpenses: number; netBalance: number; transactionCount: number }
interface PaymentStats { total: number; pending: number; paid: number; cancelled: number; totalAmount: number }
interface ContentStats {
  thisMonth: { voice: number; edit: number; total: number };
  lastMonth: { voice: number; edit: number; total: number };
  change: number;
}
interface ContentTrendPoint { month: string; label: string; voice: number; edit: number; total: number }
interface TeamContentEntry { userId: string; name: string; voice: number; edit: number; total: number }

export interface DashboardAdminProps {
  viewer: Pick<User, 'id' | 'full_name' | 'email' | 'avatar_url' | 'created_at'>;
  contentQueue: ContentQueueItem[];
  allWorkItems: WorkItem[];
  allUsers: User[];
  paymentStats: PaymentStats;
  monthlyFinanceStats: MonthlyFinanceStats;
  unpaidTotal: number;
  contentStats: ContentStats;
  contentTrend: ContentTrendPoint[];
  teamContentStats: TeamContentEntry[];
  weeklyGoalProgress: WeeklyGoalProgress[];
  weeklySchedule: DaySchedule[];
  /** Açık planlı yayınlar (yaklaşan + tarihi geçip girilmeyen). */
  streamPlans: ContentPlan[];
  currentMonth: string;
  /** "Bugün" panosu — today-board-data.ts'te hazırlanır. */
  board: TodayBoardProps;
  growth: GrowthGoalsView;
  /** Hangi platformdan ne kadar süredir veri geliyor. */
  freshness: DataFreshnessReport;
  /** Son 12 ayın geliri, gideri, neti — rakam şeridi ve gelir grafiği. */
  financeTrend: FinancePoint[];
}

const STATUS = {
  DRAFT: { label: 'Onay bekliyor', color: 'var(--color-text-secondary)', bg: 'var(--color-bg-tertiary)' },
  APPROVED: { label: 'Ödeme bekliyor', color: 'var(--color-warning)', bg: 'var(--color-warning-muted)' },
  PAID: { label: 'Ödendi', color: 'var(--color-success)', bg: 'var(--color-success-muted)' },
} as const;

const VERB: Record<string, string> = { STREAM: 'yayınını ekledi', VOICE: 'seslendirmesini ekledi', EDIT: 'kurgusunu ekledi' };

/** Üretimdeki aşamalar: fikirler ve yayınlananlar hat sayılmaz. */
const PIPELINE = STAGES.filter((s) => s.key !== 'FIKIR' && s.key !== 'YAYINLANDI');

/** Ham veriden admin ekranının ihtiyaç duyduğu her şeyi tek yerde hesaplar. */
function buildAdminView(p: DashboardAdminProps) {
  const today = todayStr();
  const [, cm] = p.currentMonth.split('-').map(Number);
  const users = new Map(p.allUsers.map((u) => [u.id, u]));
  const nameOf = (id: string | null) => (id ? users.get(id)?.full_name ?? null : null);


  const active = p.contentQueue.filter((c) => PIPELINE.some((s) => s.key === c.stage));
  const pipeline = PIPELINE.map(({ key, label, color }) => {
    const items = active.filter((c) => c.stage === key);
    const oldest = items.map((c) => c.stage_changed_at).sort()[0];
    const avatars = [...new Set(items
      .map((c) => nameOf((voicePending(c) ? c.voiced_by : null) ?? (c.stage === 'KURGUDA' ? c.edited_by : null) ?? c.owner_id))
      .filter((n): n is string => Boolean(n))
      .map(initialsOf))];
    return { label, count: items.length, color, sub: oldest ? `En eski ${relPast(oldest, today)}` : '—', avatars };
  });

  const events: ActivityEvent[] = [...p.allWorkItems]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 40)
    .map((i) => {
      const who = i.user?.full_name ?? 'Bilinmiyor';
      return {
        id: i.id, kind: i.status, date: i.created_at,
        actor: who.split(' ')[0], actorName: who, actorAvatar: i.user?.avatar_url ?? null,
        subject: i.match_name || i.content_name || getWorkTypeLabel(i.work_type),
        verb: VERB[i.work_type] ?? 'işini ekledi',
        when: relPast(i.created_at, today),
        meta: `${getWorkTypeLabel(i.work_type)}${i.cost ? ` · ${formatCurrency(Number(i.cost))}` : ''}`,
        status: { ...STATUS[i.status] }, href: '/work-items',
      };
    });

  const onTrack = p.growth.rows.filter((r) => r.state === 'done' || r.state === 'onTrack').length;

  return {
    goals: { onTrack, total: p.growth.rows.length, monthName: TR_MONTHS[Number(p.growth.month.slice(5, 7)) - 1] },
    today, monthName: TR_MONTHS[cm - 1], pipeline, active, events,
    // İçerik üreten ekip: yönetici kendi üretmiyor, pasif üye de sayılmaz.
    activeMembers: p.allUsers.filter((u) => u.is_active && u.role !== 'ADMIN').length,
    // Akış son 40 işi gösterir; sayı tüm taslaklardan gelmeli (Bugün panosuyla aynı).
    workLines: [
      { label: 'iş onay bekliyor', count: p.allWorkItems.filter((i) => i.status === 'DRAFT').length, color: 'var(--color-warning)' },
      { label: 'iş ödemeye hazır', count: p.allWorkItems.filter((i) => i.status === 'APPROVED').length, color: 'var(--color-info)' },
      { label: 'iş ödendi', count: p.allWorkItems.filter((i) => i.status === 'PAID').length, color: 'var(--color-accent)' },
    ],
    draftCount: p.allWorkItems.filter((i) => i.status === 'DRAFT').length,
    team: p.teamContentStats.slice(0, 6).map((t) => ({ label: t.name.split(' ')[0], value: t.total })),
  };
}

/** Başlıktaki durum hapı: ekrandaki sayıların arkasındaki veri akıyor mu. */
function freshnessStatus({ summary }: DataFreshnessReport): React.ComponentProps<typeof PageShell>['status'] {
  if (summary.severity === 'ALERT') return { label: 'veri akışı durdu', tone: 'error', title: 'Ayrıntısı sayfanın altındaki veri akışında' };
  if (summary.severity === 'WARN') return { label: 'veri gecikti', tone: 'warning', title: 'Ayrıntısı sayfanın altındaki veri akışında' };
  return { label: 'veri güncel', tone: 'success' };
}

export function DashboardAdmin(props: DashboardAdminProps) {
  const v = buildAdminView(props);

  return (
    <PageShell
      title="Genel bakış"
      description={props.board.todayLabel}
      status={freshnessStatus(props.freshness)}
      actions={!props.board.tasksMissing && <NewTaskButton users={props.board.users} today={props.board.today} />}
    >
      <div className="space-y-6">
        <div className="space-y-2">
          <KpiRow content={props.contentTrend} finance={props.financeTrend} goals={v.goals} />
          <div className="grid gap-2 xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
            <IncomePanel trend={props.financeTrend} />
            <BalancePanel receivable={props.board.money.receivable} payable={props.board.money.payable} lines={v.workLines} />
          </div>
        </div>

        <TodayBoard {...props.board}
          growth={<GrowthGoals {...props.growth} monthName={TR_MONTHS[Number(props.growth.month.slice(5, 7)) - 1]} />} />

        {/* Aşağıdaki her sayının geçerlilik şartı: veri hâlâ akıyor mu. */}
        <DataFreshnessStrip platforms={props.freshness.platforms} summary={props.freshness.summary} />

        <WorkloadStrip title="İçerik hattı" openLabel={`${v.active.length} aktif içerik`} items={v.pipeline} />

        {/* Üretim: aylık çıktı + altı aylık seyir. Bu iki veri sayfaya zaten
            geliyordu ama hiçbir yerde çizilmiyordu. */}
        <ProductionPanel
          stats={props.contentStats}
          trend={props.contentTrend}
          monthName={v.monthName}
          activeMembers={v.activeMembers}
        />

        {/* İşler ve maliyet: kendi sayfaları var (İş Takibi, Finans). Ana sayfa
            planlamaya ayrıldı; bunlar istenince açılır. */}
        <details className="surface-card group">
          <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-[15px] font-medium text-[var(--color-text-primary)]">
            İşler ve ekip
            <span className="text-xs font-normal text-[var(--color-text-muted)]">
              {v.draftCount} onay bekleyen · {v.monthName} ekip performansı
              <ChevronDown className="ml-1 inline h-3.5 w-3.5 transition-transform group-open:rotate-180" />
            </span>
          </summary>
          <div className="space-y-3 border-t border-[var(--color-border)] p-3">
            <BarsChart
              title="Ekip performansı"
              subtitle="Bu ay kişi başı içerik · ortalamaya göre"
              chip="Bu ay"
              data={v.team}
              highlightIndex={0}
              callout="Lider"
              emptyText="Bu ay henüz içerik yok"
            />
            <ActivityFeed
              title="Ekip aktivitesi"
              events={v.events}
              viewAllHref="/work-items"
              filters={[{ key: 'all', label: 'Tümü' }, { key: 'DRAFT', label: 'Onay bekleyen' }, { key: 'APPROVED', label: 'Ödenecek' }]}
            />
          </div>
        </details>
      </div>
    </PageShell>
  );
}
