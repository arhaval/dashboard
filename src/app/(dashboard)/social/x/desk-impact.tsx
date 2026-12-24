/** Haber masası ve özel içerik işe yarıyor mu: çıkan tweet'ler kalanlara göre. */

import { Panel, PanelHeader } from '@/components/ui/panel';
import { compactTR } from '@/lib/utils/formatters';
import { IMPACT_MIN, type ImpactGroup } from '@/lib/news-match';

export function DeskImpact({ groups }: { groups: ImpactGroup[] }) {
  if (groups.every((g) => g.count === 0)) return null;
  const early = groups.some((g) => g.count < IMPACT_MIN);
  return (
    <Panel>
      <PanelHeader title="Haberler ve özel içerik işe yarıyor mu" hint="Tweet başına ortanca görüntülenme, masa açıldığından beri" />
      <dl className="grid gap-4 px-4 py-4 sm:grid-cols-2 xl:grid-cols-4">
        {groups.map((g) => (
          <div key={g.key}>
            <dt className="text-[13px] text-[var(--color-text-muted)]">{g.label}</dt>
            <dd className="mt-1 text-[26px] leading-none tabular-nums text-[var(--color-text-primary)]">{g.medianViews == null ? '–' : compactTR(Math.round(g.medianViews))}</dd>
            <dd className="mt-1.5 text-xs text-[var(--color-text-muted)]">{g.count} tweet</dd>
          </div>
        ))}
      </dl>
      {early && (
        <p className="border-t border-[var(--color-border)] px-4 py-2.5 text-xs text-[var(--color-text-muted)]">
          Karar vermek için erken: her grupta en az {IMPACT_MIN} tweet birikmeli.
        </p>
      )}
    </Panel>
  );
}
