'use client';

/**
 * Ay seçici: `‹ Temmuz 2026 ›`
 *
 * Seçim URL'de (?month=YYYY-MM) tutulur: sekmeler arasında korunur,
 * paylaşılan link doğru ayı açar, geri tuşu çalışır.
 */

import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { monthLabel } from './social-monthly.constants';
import { selectableMonths } from './month.utils';
import { Select } from '@/components/ui/select';
import { Button } from '@/components/ui/button';

export function MonthPicker({ month, available }: { month: string; available: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  // Kesintisiz aralık: hiç veri girilmemiş bir ay da seçilebilsin.
  const months = [...new Set([...selectableMonths(available), month])].sort();
  const index = months.indexOf(month);
  const older = index > 0 ? months[index - 1] : null;
  const newer = index >= 0 && index < months.length - 1 ? months[index + 1] : null;

  function go(target: string | null) {
    if (!target) return;
    const next = new URLSearchParams(params.toString());
    next.set('month', target);
    router.push(`${pathname}?${next.toString()}`);
  }

  return (
    <div
      className="surface-card inline-flex items-center gap-1 p-0.5"
    >
      <Arrow onClick={() => go(older)} disabled={!older} label="Önceki ay">
        <ChevronLeft className="h-4 w-4" />
      </Arrow>

      {/*
        Oklara ek olarak doğrudan seçim: adım adım gitmek uzun listede yoruyor
        ve bir ay atlanamadığında sıkışma hissi veriyordu. Seçim listesi her
        zaman bütün ayları gösterir.
      */}
      <Select
        value={month}
        onChange={(e) => go(e.target.value)}
        aria-label="Ay seç"
        className="w-auto text-center"
      >
        {[...months].reverse().map((m) => (
          <option className="bg-[var(--color-bg-secondary)]" key={m} value={m}>
            {monthLabel(m)}
          </option>
        ))}
      </Select>

      <Arrow onClick={() => go(newer)} disabled={!newer} label="Sonraki ay">
        <ChevronRight className="h-4 w-4" />
      </Arrow>
    </div>
  );
}

function Arrow({
  onClick,
  disabled,
  label,
  children,
}: {
  onClick: () => void;
  disabled: boolean;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      variant="ghost" size="sm" type="button"
    >
      {children}
    </Button>
  );
}
