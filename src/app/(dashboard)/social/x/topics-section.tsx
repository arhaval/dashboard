/**
 * Konular: oyuncu / takım / turnuva / tema yan yana. Çubuk konunun getirdiği
 * görüntülenme, rengi ve sağdaki sayı konunun tutup tutmadığı (kat).
 */

import { Panel, PanelEmpty, PanelHeader } from '@/components/ui/panel';
import { TickMeter, type TickTone } from '@/components/ui/tick-meter';
import { compactTR } from '@/lib/utils/formatters';
import { formatRatio } from '@/lib/what-works';
import { MIN_GROUP, groupVerdict, type TopicSection } from '@/lib/x-desk';

const TONE: Record<ReturnType<typeof groupVerdict>, { meter: TickTone; ink: string }> = {
  works: { meter: 'success', ink: 'text-[var(--color-success)]' },
  even: { meter: 'muted', ink: 'text-[var(--color-text-secondary)]' },
  fails: { meter: 'warning', ink: 'text-[var(--color-warning)]' },
};

export function TopicsSection({ topics }: { topics: TopicSection[] }) {
  return (
    <Panel>
      <PanelHeader title="Hangi konu tutuyor" hint="Son 6 ay · çubuk getirdiği görüntülenme, sağdaki sayı ortanca tweet'in kaç katı" />
      {topics.length === 0
        ? <PanelEmpty>Bir konunun sonuç vermesi için en az {MIN_GROUP} tweet gerekiyor; henüz o kadar tweet&apos;i olan konu yok.</PanelEmpty>
        : (
          <div className="grid gap-x-8 gap-y-6 px-4 py-4 sm:grid-cols-2 xl:grid-cols-4">
            {topics.map((section) => {
              const top = Math.max(...section.topics.map((t) => t.impressions), 1);
              return (
                <section key={section.group}>
                  <h4 className="text-[13px] text-[var(--color-text-muted)]">{section.label}</h4>
                  <ul className="mt-3 space-y-4">
                    {section.topics.map((t) => {
                      const tone = TONE[groupVerdict(t.ratio)];
                      return (
                        <li key={t.key}>
                          <p className="flex items-baseline justify-between gap-2 text-sm">
                            <span className="truncate text-[var(--color-text-primary)]">{t.label}</span>
                            <span className={`tabular-nums ${tone.ink}`}>{formatRatio(t.ratio)}</span>
                          </p>
                          <TickMeter className="mt-1.5" pct={(t.impressions / top) * 100} tone={tone.meter} label={`${t.label} görüntülenme`} />
                          <p className="mt-1 text-xs tabular-nums text-[var(--color-text-muted)]">{compactTR(t.impressions)} · {t.count} tweet</p>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
    </Panel>
  );
}
