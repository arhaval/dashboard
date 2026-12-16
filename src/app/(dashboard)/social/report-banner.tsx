/**
 * "Rapor hazır değil" şeridi.
 *
 * Durum TABLODA TUTULMUYOR, doluluktan türetiliyor: eksik alan kaldığı sürece
 * görünür, tamamlanınca kendiliğinden kaybolur. Kaydedilen bir bildirim
 * durumu tutulsaydı kullanıcı veriyi girdikten sonra da "hazır değil" yazmaya
 * devam edebilirdi.
 */

import Link from 'next/link';
import { FileWarning } from 'lucide-react';
import { monthLabel, type MonthCompleteness } from './social-monthly.constants';
import { buttonClass } from '@/components/ui/button';

export function ReportBanner({ completeness }: { completeness: MonthCompleteness }) {
  if (completeness.isComplete || completeness.total === 0) return null;

  const missing = completeness.total - completeness.filled;

  return (
    <div
      className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[var(--radius-md)] px-4 py-3 bg-[var(--color-warning-muted)]"
      style={{ border: '1px solid transparent' }}
    >
      <FileWarning className="h-4 w-4 flex-shrink-0 text-[var(--color-warning)]" />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold text-[var(--color-text-primary)]">
          {monthLabel(completeness.month)} raporu hazır değil
        </p>
        <p className="text-xs text-[var(--color-text-secondary)]">
          {completeness.filled} / {completeness.total} metrik toplandı. {missing} alanı tamamlayarak raporu kapat.
        </p>
      </div>
      <Link
        href={`/social/data?month=${completeness.month}`}
        className={buttonClass({ variant: 'default', size: 'xs' })}
      >
        Raporu Tamamla
      </Link>
    </div>
  );
}
