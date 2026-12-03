'use client';

/**
 * "Büyüme hedefleri" — ana ekranda ayın hedefi ve temposu.
 * Hedef varsa: ay başından bu yana yolun ne kadarı alındı, tempo çizgisi
 * (ayın bugüne kadarki kısmı) ve "günde ~N gerekiyor".
 * Hedef yoksa: geçen ayın temposundan öneri; düzeltip tek tıkla koyulur.
 * Hesap src/lib/growth-goals.ts'de; bu bileşen yalnızca çizer.
 */

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowUpRight } from 'lucide-react';
import { cn, getPlatformLabel } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { saveGrowthGoals } from '@/app/(dashboard)/social/metrics-actions';
import type { GoalState, GoalSuggestion, GrowthGoalRow } from '@/lib/growth-goals';
import { PANEL, PanelHead } from './board-parts';

const fmt = (n: number) => n.toLocaleString('tr-TR');

const STATE: Record<GoalState, { bar: string; text: string }> = {
  done: { bar: 'bg-[var(--color-success)]', text: 'text-[var(--color-success)]' },
  onTrack: { bar: 'bg-[var(--color-accent)]', text: 'text-[var(--color-text-secondary)]' },
  behind: { bar: 'bg-[var(--color-warning)]', text: 'text-[var(--color-warning)]' },
  noData: { bar: 'bg-[var(--color-accent)]', text: 'text-[var(--color-text-muted)]' },
};

function stateLine(r: GrowthGoalRow, ahead: boolean): string {
  if (r.state === 'done') return 'Hedef tuttu';
  const need = r.perDay !== null ? `günde ~${fmt(r.perDay)}` : `${fmt(r.remaining)} kaldı`;
  if (ahead) return `Ay başlayınca ${need}`;
  if (r.state === 'noData') return 'Bu ayın verisi henüz gelmedi';
  return r.state === 'behind' ? `Geride · ${need} gerekiyor` : `Yolunda · ${need}`;
}

function GoalCell({ r, ahead }: { r: GrowthGoalRow; ahead: boolean }) {
  const s = STATE[r.state];
  const pct = Math.round(r.progress * 100);
  return (
    <li className="min-w-0 px-4 py-3">
      <div className="flex items-baseline justify-between gap-2">
        <p className="truncate text-sm text-[var(--color-text-primary)]">
          {getPlatformLabel(r.platform)} <span className="text-[var(--color-text-muted)]">· {r.label}</span>
        </p>
        <span className={cn('font-mono text-xs tabular-nums', s.text)}>%{pct}</span>
      </div>
      <div className="relative mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--color-bg-tertiary)]">
        <div className={cn('h-full rounded-full', s.bar)} style={{ width: `${Math.min(pct, 100)}%` }} />
        {r.expected > 0 && r.expected < 1 && (
          <div className="absolute top-0 h-full w-0.5 bg-[var(--color-text-muted)]" style={{ left: `${r.expected * 100}%` }}
            title="Bugüne kadar olması gereken" />
        )}
      </div>
      <div className="mt-1.5 flex items-baseline justify-between gap-2 text-[11px]">
        <span className="font-mono tabular-nums text-[var(--color-text-muted)]">{fmt(r.actual)} → {fmt(r.target)}</span>
        <span className={cn('truncate', s.text)}>{stateLine(r, ahead)}</span>
      </div>
    </li>
  );
}

function SuggestForm({ month, monthName, suggestions }: { month: string; monthName: string; suggestions: GoalSuggestion[] }) {
  const router = useRouter();
  const [values, setValues] = React.useState(() => suggestions.map((s) => String(s.target)));
  const [error, setError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  const save = () => {
    const goals = suggestions.map((s, i) => ({ platform: s.platform, metric_key: s.metricKey, target_value: Number(values[i]) }));
    if (goals.some((g) => !Number.isInteger(g.target_value) || g.target_value <= 0)) {
      setError('Her hedef pozitif bir tam sayı olmalı.');
      return;
    }
    startTransition(async () => {
      setError(null);
      const res = await saveGrowthGoals({ month, goals });
      if (res.success) router.refresh();
      else setError(res.error ?? 'Kaydedilemedi');
    });
  };

  return (
    <div className="px-4 py-3">
      <p className="text-sm text-[var(--color-text-secondary)]">
        {monthName} için hedef yok. Geçen ayın temposundan biraz yukarısını öneriyorum; istediğini değiştir.
      </p>
      <ul className="mt-3 divide-y divide-[var(--color-border)]">
        {suggestions.map((s, i) => (
          <li key={`${s.platform}-${s.metricKey}`} className="flex items-center gap-3 py-2">
            <p className="min-w-0 flex-1 truncate text-sm text-[var(--color-text-primary)]">
              {getPlatformLabel(s.platform)} <span className="text-[var(--color-text-muted)]">· {s.label}</span>
            </p>
            <span className="hidden font-mono text-xs tabular-nums text-[var(--color-text-muted)] sm:inline">şu an {fmt(s.current)}</span>
            <Input type="number" inputMode="numeric" min={1} value={values[i]} aria-label={`${s.label} hedefi`}
              onChange={(e) => setValues((v) => v.map((x, j) => (j === i ? e.target.value : x)))}
              className="h-8 w-32 font-mono tabular-nums" />
          </li>
        ))}
      </ul>
      {error && <p className="mt-2 text-xs text-[var(--color-error)]">{error}</p>}
      <div className="mt-3 flex justify-end">
        <Button size="sm" onClick={save} disabled={pending}>{pending ? 'Kaydediliyor…' : `${monthName} hedeflerini koy`}</Button>
      </div>
    </div>
  );
}

export function GrowthGoals({
  month,
  monthName,
  ahead,
  rows,
  suggestions,
}: {
  month: string;
  monthName: string;
  /** Hedef ayı henüz başlamadı (ay sonunda gelecek ay planlanıyor). */
  ahead: boolean;
  rows: GrowthGoalRow[];
  suggestions: GoalSuggestion[];
}) {
  if (rows.length === 0 && suggestions.length === 0) return null;
  const onTrack = rows.filter((r) => r.state === 'done' || r.state === 'onTrack').length;

  return (
    <section className={PANEL}>
      <PanelHead title={`${monthName} hedefleri`}>
        <div className="flex items-center gap-3 text-xs">
          {rows.length > 0 && !ahead && (
            <span className="text-[var(--color-text-muted)]">
              <span className="font-mono tabular-nums text-[var(--color-text-primary)]">{onTrack}/{rows.length}</span> yolunda
            </span>
          )}
          <Link href={`/social/data?month=${month}#hedefler`}
            className="inline-flex items-center gap-1 text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">
            {rows.length ? 'Düzenle' : 'Elle gir'} <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </PanelHead>
      {rows.length > 0 ? (
        <ul className="grid divide-y divide-[var(--color-border)] sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-3">
          {rows.map((r) => <GoalCell key={`${r.platform}-${r.metricKey}`} r={r} ahead={ahead} />)}
        </ul>
      ) : (
        <SuggestForm month={month} monthName={monthName} suggestions={suggestions} />
      )}
    </section>
  );
}
