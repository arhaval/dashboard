import { NotebookPen as PageIcon } from 'lucide-react';
import { redirect } from 'next/navigation';
import { PageShell } from '@/components/layout';
import { userService } from '@/services';
import { dailyReportService, toJournalDay } from '@/services/daily-report.service';
import { journalStreak, type JournalDay } from '@/lib/day-journal';
import { todayTR } from '@/lib/utils/dates';
import { JournalBook } from './journal-book';

export const dynamic = 'force-dynamic';

/** Geriye kaç gün gösterilir (~4 ay). Daha eskisi aramayla değil, veritabanında. */
const HISTORY_DAYS = 120;

/**
 * Günlük — her günün notu ve rakamları, haftalara ayrılmış.
 * Kayıt daily_reports'ta (ana ekrandaki "Günün notu" ile aynı satır).
 * Gelir/gider rakamı içerdiği için yalnızca admin.
 */
export default async function GunlukPage({ searchParams }: { searchParams: Promise<{ gun?: string }> }) {
  const user = await userService.getCurrentUser();
  if (!user) redirect('/login');
  if (user.role !== 'ADMIN') redirect('/');

  const today = todayTR();
  const { gun } = await searchParams;
  const editDay = gun && /^\d{4}-\d{2}-\d{2}$/.test(gun) && gun <= today ? gun : today;

  const [{ reports, missingTable }, writtenDates] = await Promise.all([
    dailyReportService.getRecent(HISTORY_DAYS),
    dailyReportService.getWrittenDates(),
  ]);

  const days: JournalDay[] = reports.map(toJournalDay);
  const editing = days.find((d) => d.date === editDay) ?? { date: editDay, note: null, learned: null, plan: [], metrics: null };

  return (
    <PageShell
      icon={PageIcon}
      title="Günlük"
      description="Her akşam üç soru: ne yaptık, ne öğrendik, yarın ne yapacağız. Yarının maddeleri sabah ana ekranda plan olur."
    >
      {missingTable ? (
        <div className="rounded-[var(--radius-md)] border border-[var(--color-warning)] bg-[var(--color-warning-muted)] px-4 py-3 text-sm text-[var(--color-warning)]">
          Veritabanı güncellemesi bekliyor: <code>20261201_day_journal.sql</code> çalıştırılmalı.
        </div>
      ) : (
        <JournalBook today={today} editing={editing} days={days} writtenDates={writtenDates}
          streak={journalStreak(writtenDates, today)} />
      )}
    </PageShell>
  );
}
