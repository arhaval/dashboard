/**
 * Haftalık İstihbarat Raporu
 * İçerik + Finans + Ekip — haftalık performans özeti
 */

import { redirect } from 'next/navigation';
import Link from 'next/link';
import { CalendarRange, ChevronLeft, Target } from 'lucide-react';
import { PageShell } from '@/components/layout';
import { Badge } from '@/components/ui/badge';
import { buttonClass } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { KpiCard } from '@/components/ui/kpi-card';
import { LinkTabs } from '@/components/ui/link-tabs';
import { PrintButton } from '@/components/ui/print-button';
import { SectionHeader } from '@/components/ui/section';
import { TickMeter } from '@/components/ui/tick-meter';
import { REPORT_TABS } from '@/constants/report-tabs';
import { cn, formatCurrency } from '@/lib/utils';
import { userService } from '@/services';
import { intelligenceReportService, getPrevWeekRange } from '@/services/intelligence-report.service';
import { ReportCard } from '../report-parts';

const PLATFORM_LABEL: Record<string, string> = {
  YOUTUBE: 'YouTube', INSTAGRAM: 'Instagram', X: 'Twitter/X',
};
const SUBTYPE_LABEL: Record<string, string> = {
  VIDEO: 'Video', SHORTS: 'Shorts', REELS: 'Reels', POST: 'Gönderi',
};

const STATUS: Record<string, { label: string; tone: 'success' | 'warning' | 'error' }> = {
  hit: { label: 'Tutturuldu', tone: 'success' },
  close: { label: 'Yakın', tone: 'warning' },
  miss: { label: 'Eksik', tone: 'error' },
};

function NoteList({ title, info, items, dot }: { title: string; info: string; items: string[]; dot: string }) {
  return (
    <ReportCard title={title} info={info}>
      <ul className="mt-3 space-y-2.5 text-sm text-[var(--color-text-primary)]">
        {items.map((text) => (
          <li key={text} className="flex items-start gap-2.5">
            <i className={cn('mt-[7px] h-1.5 w-1.5 flex-shrink-0 rounded-full', dot)} aria-hidden /> {text}
          </li>
        ))}
      </ul>
    </ReportCard>
  );
}

// ─── Page ─────────────────────────────────────────────

interface WeeklyReportPageProps {
  searchParams: Promise<{ week?: string }>;
}

export default async function WeeklyReportPage({ searchParams }: WeeklyReportPageProps) {
  const currentUser = await userService.getCurrentUser();
  if (!currentUser || currentUser.role !== 'ADMIN') redirect('/');

  const params = await searchParams;
  const report = await intelligenceReportService.getWeeklyReport(params.week);
  const prevWeek = getPrevWeekRange();

  const scoreLabel = report.score >= 75 ? 'İyi' : report.score >= 40 ? 'Orta' : 'Dikkat';
  const empty = report.highlights.length === 0 && report.gaps.length === 0;

  return (
    <PageShell
      title="Haftalık Rapor"
      description={report.week.label}
      actions={
        <>
          <Link href={`/reports/weekly?week=${prevWeek.start}`} title={prevWeek.label} className={buttonClass({ variant: 'secondary', className: 'print:hidden' })}>
            <ChevronLeft className="h-4 w-4" /> Geçen hafta
          </Link>
          <PrintButton label="PDF" />
        </>
      }
    >
      <div className="mb-3 print:hidden"><LinkTabs items={REPORT_TABS} /></div>

      <div className="grid grid-cols-2 gap-2 xl:grid-cols-[1.7fr_repeat(3,minmax(0,1fr))]">
        <KpiCard className="max-xl:col-span-2" label="Haftalık skor" info="İçerik hedefi, para ve tamamlanan işlerden hesaplanan 100 üzerinden puan"
          value={String(report.score)} hint="/ 100" featured={{ pct: report.score, label: scoreLabel }} />
        <KpiCard label="İçerik üretimi" info="Haftanın içerik hedefinden yapılanlar" value={`${report.totalDone}/${report.totalTarget}`} hint={`%${report.contentAchievementPct} tamamlandı`} />
        <KpiCard label="İşler" info="Bu hafta tamamlanan iş kayıtları" value={String(report.completedWorkItems)} hint={`${report.pendingWorkItems} iş bekliyor`} />
        <KpiCard className="max-xl:col-span-2" label="Net" info="Bu haftanın geliri eksi gideri" value={formatCurrency(report.weekNet)}
          hint={`gelir ${formatCurrency(report.weekIncome)} · gider ${formatCurrency(report.weekExpense)}`} />
      </div>

      <div className="mt-6 grid items-start gap-2 lg:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
        <section>
          <SectionHeader title="İçerik hedefleri" hint={report.week.label} />
          <div className="surface-card overflow-hidden">
            {report.contentRows.length === 0 ? (
              <EmptyState icon={Target} title="Haftalık hedef yok" text="Bu hafta için içerik hedefi belirlenmemiş." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead>
                    <tr className="border-b border-[var(--color-border)]">
                      {['Platform', 'Tür', 'Yapılan', 'İlerleme', 'Durum'].map((h) => (
                        <th key={h} className="px-4 py-3 text-left text-xs font-medium text-[var(--color-text-muted)]">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {report.contentRows.map((row) => {
                      const status = STATUS[row.status] ?? STATUS.miss;
                      return (
                        <tr key={`${row.platform}-${row.sub_type}`} className="border-b border-[var(--color-border)] last:border-0">
                          <td className="px-4 py-3 text-[var(--color-text-primary)]">{PLATFORM_LABEL[row.platform]}</td>
                          <td className="px-4 py-3 text-[var(--color-text-secondary)]">{SUBTYPE_LABEL[row.sub_type]}</td>
                          <td className="px-4 py-3 tabular-nums text-[var(--color-text-primary)]">{row.done} <span className="text-[var(--color-text-muted)]">/ {row.target}</span></td>
                          <td className="w-2/5 px-4 py-3">
                            <TickMeter pct={row.target > 0 ? (row.done / row.target) * 100 : 0} tone={status.tone} label={PLATFORM_LABEL[row.platform]} />
                          </td>
                          <td className="px-4 py-3"><Badge tone={status.tone}>{status.label}</Badge></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        <section>
          <SectionHeader title="Haftanın özeti" />
          <div className="space-y-2">
            {report.highlights.length > 0 && (
              <NoteList title="İyi gidenler" info="Bu hafta hedefini tutan ya da artan şeyler" items={report.highlights} dot="bg-[var(--color-success)]" />
            )}
            {report.gaps.length > 0 && (
              <NoteList title="Eksikler" info="Bu hafta hedefin altında kalan şeyler" items={report.gaps} dot="bg-[var(--color-error)]" />
            )}
            {empty && (
              <div className="surface-card"><EmptyState icon={CalendarRange} title="Henüz veri yok" text="Hafta ilerledikçe öne çıkanlar burada toplanır." /></div>
            )}
          </div>
        </section>
      </div>
    </PageShell>
  );
}
