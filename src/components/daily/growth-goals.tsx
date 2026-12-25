'use client';

/**
 * "Büyüme hedefleri" — ana ekranda ayın hedefi ve temposu.
 * Hedef varsa: ay başından bu yana yolun ne kadarı alındı, tempo çizgisi
 * (ayın bugüne kadarki kısmı) ve "günde ~N gerekiyor".
 * Hedef yoksa: geçen ayın temposundan öneri; düzeltip tek tıkla koyulur.
 * Hesap src/lib/growth-goals.ts'de; bu bileşen yalnızca çizer.
 */

import * as React from 'react';
import { useActionTransition } from '@/hooks/use-action-transition';
import { useRouter } from 'next/navigation';
import { cn, getPlatformLabel } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { saveGrowthGoals } from '@/app/(dashboard)/social/metrics-actions';
import type { GoalState, GoalSuggestion, GrowthGoalRow } from '@/lib/growth-goals';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Ring } from '@/components/ui/ring';
import { TickMeter, type TickTone } from '@/components/ui/tick-meter';
import { SectionHead } from '@/components/dashboard/widgets';
import { PANEL } from './board-parts';

const fmt = (n: number) => n.toLocaleString('tr-TR');

const STATE: Record<GoalState, { tick: TickTone; badge: BadgeTone; label: string; text: string }> = {
  done: { tick: 'success', badge: 'success', label: 'Tuttu', text: 'text-[var(--color-success)]' },
  onTrack: { tick: 'success', badge: 'success', label: 'Yolunda', text: 'text-[var(--color-success)]' },
  behind: { tick: 'warning', badge: 'warning', label: 'Geride', text: 'text-[var(--color-warning)]' },
  noData: { tick: 'muted', badge: 'neutral', label: 'Veri yok', text: 'text-[var(--color-text-muted)]' },
};

function needLine(r: GrowthGoalRow, ahead: boolean): string {
  if (r.state === 'done') return 'hedef aşıldı';
  const need = r.perDay !== null ? `günde ~${fmt(r.perDay)}` : `${fmt(r.remaining)} kaldı`;
  if (ahead) return `ay başlayınca ${need}`;
  return r.state === 'noData' ? 'bu ayın verisi gelmedi' : `${need} gerekiyor`;
}

function GoalRow({ r, ahead }: { r: GrowthGoalRow; ahead: boolean }) {
  const s = STATE[r.state];
  const pct = Math.round(r.progress * 100);
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-2.5 odd:bg-[var(--color-table-row-even)] md:grid-cols-[170px_150px_minmax(80px,1fr)_48px_76px]">
      <span className="min-w-0">
        <span className="block truncate text-sm text-[var(--color-text-primary)]">{getPlatformLabel(r.platform)}</span>
        <span className="block truncate text-xs text-[var(--color-text-muted)]">{r.label}</span>
      </span>
      <span className="min-w-0 max-md:text-right">
        <span className="block truncate text-sm tabular-nums text-[var(--color-text-primary)]">{fmt(r.actual)}<span className="text-[var(--color-text-muted)]"> / {fmt(r.target)}</span></span>
        <span className="block truncate text-xs text-[var(--color-text-muted)]">{needLine(r, ahead)}</span>
      </span>
      <TickMeter pct={pct} tone={s.tick} label={`${getPlatformLabel(r.platform)} ${r.label}`}
        mark={r.expected > 0 && r.expected < 1 ? { pct: r.expected * 100, title: 'Bugüne kadar olması gereken' } : undefined} />
      <span className="flex items-center justify-end gap-2 md:contents">
        <span className={cn('text-right text-sm tabular-nums', s.text)}>%{pct}</span>
        <Badge tone={s.badge} className="justify-self-start max-md:hidden">{s.label}</Badge>
      </span>
    </li>
  );
}

function SuggestForm({ month, monthName, suggestions }: { month: string; monthName: string; suggestions: GoalSuggestion[] }) {
  const router = useRouter();
  const [values, setValues] = React.useState(() => suggestions.map((s) => String(s.target)));
  const [error, setError] = React.useState<string | null>(null);
  const [pending, startTransition] = useActionTransition();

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
            <span className="hidden text-xs tabular-nums text-[var(--color-text-muted)] sm:inline">şu an {fmt(s.current)}</span>
            <Input type="number" inputMode="numeric" min={1} value={values[i]} aria-label={`${s.label} hedefi`}
              onChange={(e) => setValues((v) => v.map((x, j) => (j === i ? e.target.value : x)))}
              className="h-8 w-32 tabular-nums" />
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

  const heading = (
    <SectionHead title={`${monthName} hedefleri`} chip={rows.length > 0 ? `${rows.length} hedef` : undefined}
      action={{ label: rows.length ? 'Düzenle' : 'Elle gir', href: `/social/data?month=${month}#hedefler` }} />
  );
  if (rows.length === 0) {
    return <section>{heading}<div className={PANEL}><SuggestForm month={month} monthName={monthName} suggestions={suggestions} /></div></section>;
  }

  const pct = Math.round((onTrack / rows.length) * 100);
  return (
    <section>
      {heading}
      <div className="grid gap-2 lg:grid-cols-[minmax(220px,1fr)_minmax(0,3fr)]">
        <div className="surface-card flex flex-col items-center justify-center gap-4 p-5 text-center">
          <Ring pct={pct} value={`%${pct}`} label="yolunda"
            color={pct < 40 ? 'var(--color-error)' : pct < 75 ? 'var(--color-warning)' : 'var(--color-accent)'} />
          <p className="text-sm text-[var(--color-text-primary)]">
            <span className="mb-0.5 block text-xs text-[var(--color-text-muted)]">{ahead ? 'Ay henüz başlamadı' : 'Tutan ya da temposunda giden'}</span>
            {rows.length} hedefin {onTrack} tanesi
          </p>
        </div>
        <ul className={PANEL}>
          {rows.map((r) => <GoalRow key={`${r.platform}-${r.metricKey}`} r={r} ahead={ahead} />)}
        </ul>
      </div>
    </section>
  );
}
