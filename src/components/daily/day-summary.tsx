'use client';

/**
 * Günün özeti + notu — bugünün canlı rakamları ve akşam ritüelinin üç sorusu.
 * Bugünün rakamı sayfa açıldıkça hesaplanır; gece 23:45'te cron aynı
 * fonksiyonla (buildDayMetrics) dondurur ve takipçi farkını ekler.
 * Geçmiş günler /gunluk sayfasında.
 */

import { summarizeDay, type DayMetrics } from '@/lib/daily-ops';
import { DayJournal, type JournalValue } from './day-journal';

function Pill({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 py-2">
      <p className="text-[11px] text-[var(--color-text-muted)]">{label}</p>
      <p className="mt-0.5 text-base font-semibold tabular-nums" style={{ color: tone ?? 'var(--color-text-primary)' }}>{value}</p>
    </div>
  );
}

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

export function DaySummary({
  today,
  metrics,
  journal,
  draft,
  yesterdayMetrics,
  missingTable,
}: {
  today: string;
  metrics: DayMetrics;
  journal: JournalValue;
  draft: string;
  yesterdayMetrics: DayMetrics | null;
  missingTable: boolean;
}) {
  const social = yesterdayMetrics;

  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-[var(--color-text-secondary)]">{summarizeDay(metrics)}</p>

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        <Pill label="Yayın" value={metrics.maps ? `${metrics.streams} · ${metrics.maps}h` : String(metrics.streams)} />
        <Pill label="Seslendirme" value={String(metrics.voice)} />
        <Pill label="Kurgu" value={String(metrics.edit)} />
        <Pill label="Yayınlanan" value={String(metrics.published)} />
        <Pill label="Görev bitti" value={String(metrics.tasksDone)}
          tone={metrics.tasksOverdue ? 'var(--color-warning)' : undefined} />
        <Pill label="Gelir" value={metrics.income ? `${Math.round(metrics.income / 1000)}K ₺` : '—'}
          tone={metrics.income ? 'var(--color-success)' : undefined} />
      </div>

      {social && (social.youtubeDelta != null || social.instagramDelta != null) && (
        <p className="text-xs text-[var(--color-text-muted)]">
          Dün:{' '}
          {social.youtubeDelta != null && <span>YouTube {signed(social.youtubeDelta)} abone</span>}
          {social.youtubeDelta != null && social.instagramDelta != null && ' · '}
          {social.instagramDelta != null && <span>Instagram {signed(social.instagramDelta)} takipçi</span>}
        </p>
      )}

      {missingTable ? (
        <p className="text-xs text-[var(--color-warning)]">Günün notu için 20261201 migration&apos;ı uygulanmalı.</p>
      ) : (
        <div className="border-t border-[var(--color-border)] pt-4">
          <DayJournal key={today} day={today} isToday initial={journal} draft={draft || undefined} />
        </div>
      )}
    </div>
  );
}
