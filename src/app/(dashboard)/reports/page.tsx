/**
 * Aylık İstihbarat Raporu
 * Büyüme · İçerik · Sosyal · Finans — kapsamlı aylık özet
 */

import { redirect } from 'next/navigation';
import { Youtube, Instagram, Tv2 } from 'lucide-react';
import { PageShell } from '@/components/layout';
import { BarPlot } from '@/components/charts/bar-plot';
import { KpiCard } from '@/components/ui/kpi-card';
import { LinkTabs } from '@/components/ui/link-tabs';
import { PrintButton } from '@/components/ui/print-button';
import { SectionHeader } from '@/components/ui/section';
import { pctChange } from '@/components/ui/trend';
import { REPORT_TABS } from '@/constants/report-tabs';
import { formatCurrency } from '@/lib/utils';
import { userService } from '@/services';
import { intelligenceReportService } from '@/services/intelligence-report.service';
import { MonthPicker } from './month-picker';
import { MeterLine, PlatformReport, ReportCard, compactNumber } from './report-parts';

/** Büyüme skorunun karşılığı (0-100). */
function scoreLabel(score: number) {
  return score >= 75 ? 'İyi' : score >= 40 ? 'Orta' : 'Dikkat';
}

interface ReportsPageProps {
  searchParams: Promise<{ month?: string }>;
}

export default async function ReportsPage({ searchParams }: ReportsPageProps) {
  const currentUser = await userService.getCurrentUser();
  if (!currentUser || currentUser.role !== 'ADMIN') redirect('/');

  const params = await searchParams;
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const month = params.month ?? currentMonth;

  // Generate last 12 months for the picker
  const months: string[] = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }

  const [report, trend] = await Promise.all([
    intelligenceReportService.getMonthlyReport(month),
    intelligenceReportService.getGrowthTrend(6),
  ]);

  const { youtube, instagram, twitch } = report;
  const views = trend.map((t) => ({ label: t.label.split(' ')[0], value: t.ytViews + t.igViews }));
  const selected = trend.findIndex((t) => t.month === month);
  const lead = selected >= 0 ? selected : trend.length - 1;
  const KIYAS = 'geçen aya göre';

  return (
    <PageShell
      title="Aylık Rapor"
      description={report.monthLabel}
      actions={
        <>
          <MonthPicker months={months} currentMonth={month} />
          <PrintButton label="PDF" />
        </>
      }
    >
      <div className="mb-3 print:hidden"><LinkTabs items={REPORT_TABS} /></div>

      <div className="grid grid-cols-2 gap-2 xl:grid-cols-[1.7fr_repeat(3,minmax(0,1fr))]">
        <KpiCard className="max-xl:col-span-2" label="Büyüme skoru" info="YouTube, Instagram ve içerik sayısındaki büyümenin ortalaması; 50 geçen ayla aynı demek"
          value={String(report.growthScore)} hint="/ 100" featured={{ pct: report.growthScore, label: scoreLabel(report.growthScore) }} />
        <KpiCard label="İçerik üretimi" info="Bu ay tamamlanan içerikler" value={String(report.contentTotal)}
          change={pctChange(report.contentTotal, report.contentPrevTotal)} hint={KIYAS} />
        <KpiCard label="Hedef başarısı" info="Bu ayın hedeflerinden ulaşılan oran" value={`%${report.goalAchievementPct}`}
          hint={`${report.overdueCount} gecikmiş görev`} />
        <KpiCard className="max-xl:col-span-2" label="Net" info="Bu ayın geliri eksi gideri" value={formatCurrency(report.net)}
          change={pctChange(report.net, report.prevNet)} hint={KIYAS} />
      </div>

      <div className="mt-2 grid gap-2 lg:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
        <ReportCard title="Görüntülenme · son 6 ay" info="YouTube video ve Shorts ile Instagram görüntülenmelerinin toplamı">
          <p className="mt-3 flex items-baseline gap-2.5 text-xs text-[var(--color-text-muted)]">
            <span className="text-[34px] leading-none tabular-nums text-[var(--color-text-primary)]">{compactNumber(views[lead]?.value ?? 0)}</span>
            {trend[lead]?.label} · {trend[lead]?.content ?? 0} içerik
          </p>
          <BarPlot className="mt-6 min-h-[220px] flex-1" data={views} highlightIndex={lead} format={compactNumber} />
        </ReportCard>

        <div className="flex flex-col gap-2">
          <ReportCard title="Para" info="Deftere girilen gelir ve gider" className="flex-1">
            <dl className="mt-3 divide-y divide-[var(--color-border)]">
              {[
                { label: 'Gelir', value: report.income, prev: report.prevIncome },
                { label: 'Gider', value: report.expense, prev: report.prevExpense },
                { label: 'Net', value: report.net, prev: report.prevNet },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <dt className="text-[var(--color-text-secondary)]">{row.label}</dt>
                  <dd className="text-right tabular-nums text-[var(--color-text-primary)]">
                    {formatCurrency(row.value)}
                    <span className="ml-2 text-xs text-[var(--color-text-muted)]">geçen ay {formatCurrency(row.prev)}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </ReportCard>
          <ReportCard title="İçerik dağılımı" info="Tamamlanan içerikler, iş türüne göre" className="flex-1">
            <ul className="mt-4 space-y-3.5">
              {[
                { label: 'Kurgu', value: report.byType.EDIT, tone: 'success' as const },
                { label: 'Seslendirme', value: report.byType.VOICE, tone: 'warning' as const },
                { label: 'Yayın', value: report.byType.STREAM, tone: 'info' as const },
              ].map((row) => (
                <MeterLine key={row.label} label={row.label} value={String(row.value)} tone={row.tone}
                  pct={report.contentTotal > 0 ? Math.round((row.value / report.contentTotal) * 100) : 0} />
              ))}
            </ul>
          </ReportCard>
        </div>
      </div>

      <section className="mt-6">
        <SectionHeader title="Platformlar" hint={report.monthLabel} />
        <div className="grid gap-2 lg:grid-cols-3">
          <PlatformReport name="YouTube" icon={Youtube} headlineLabel="video + Shorts görüntülenmesi"
            headline={youtube.videoViews + youtube.shortsViews} prevHeadline={youtube.prevVideoViews + youtube.prevShortsViews}
            lines={[
              { label: 'Video', value: youtube.videoViews, prev: youtube.prevVideoViews },
              { label: 'Shorts', value: youtube.shortsViews, prev: youtube.prevShortsViews },
              { label: 'Canlı', value: youtube.liveViews },
              { label: 'Beğeni', value: youtube.totalLikes },
              { label: 'Yorum', value: youtube.totalComments },
              { label: 'Toplam abone', value: youtube.subscribersTotal, prev: youtube.prevSubscribersTotal },
            ]} />
          <PlatformReport name="Instagram" icon={Instagram} headlineLabel="görüntülenme"
            headline={instagram.views} prevHeadline={instagram.prevViews}
            lines={[
              { label: 'Beğeni', value: instagram.likes },
              { label: 'Yorum', value: instagram.comments },
              { label: 'Kaydetme', value: instagram.saves },
              { label: 'Paylaşım', value: instagram.shares },
              { label: 'Takipçi', value: instagram.followersTotal, prev: instagram.prevFollowersTotal },
            ]} />
          <PlatformReport name="Twitch" icon={Tv2} headlineLabel="canlı izlenme"
            headline={twitch.liveViews} prevHeadline={twitch.prevLiveViews}
            lines={[
              { label: 'Ortalama izleyici', value: twitch.avgViewers },
              { label: 'Zirve izleyici', value: twitch.peakViewers },
              { label: 'Abone', value: twitch.subsTotal },
              { label: 'Yayın süresi', value: Math.round(twitch.totalStreamMinutes / 60), unit: ' sa' },
            ]} />
        </div>
      </section>
    </PageShell>
  );
}
