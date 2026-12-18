/**
 * "Ne tutuyor?": tutan ve tutmayan konu/türler, formatlar ve son 90 günün en
 * iyi ve en kötü içerikleri. Hesap `whatWorks` (src/lib/what-works.ts).
 */

import { Badge } from '@/components/ui/badge';
import { Panel, PanelEmpty, PanelHeader } from '@/components/ui/panel';
import { compactTR } from '@/lib/utils/formatters';
import type { ForecastAccuracy } from '@/lib/content-forecast';
import { ForecastAccuracyPanel } from './forecast-accuracy-panel';
import {
  EXAMPLE_DAYS, HIT_RATIO, formatRatio, MIN_AGE_DAYS, PERF_KIND_LABELS, type Example, type GroupStat, type WhatWorks,
} from '@/lib/what-works';

const kat = formatRatio;
const pct = (r: number) => `%${Math.round(r * 100)}`;

function GroupRows({ rows, tone, empty }: { rows: GroupStat[]; tone: 'success' | 'error'; empty: string }) {
  if (rows.length === 0) return <PanelEmpty>{empty}</PanelEmpty>;
  return (
    <ul className="divide-y divide-[var(--color-border)]">
      {rows.map((g) => (
        <li key={g.key} className="flex items-center gap-3 px-4 py-2.5">
          <Badge size="sm">{g.group}</Badge>
          <span className="min-w-0 flex-1 truncate text-sm text-[var(--color-text-primary)]">{g.label}</span>
          <span className="text-xs tabular-nums text-[var(--color-text-muted)]">{g.count} içerik · {pct(g.hitRate)} tuttu</span>
          <Badge size="sm" tone={tone}>{kat(g.ratio)}</Badge>
        </li>
      ))}
    </ul>
  );
}

function ExampleRows({ rows }: { rows: Example[] }) {
  return (
    <ul className="divide-y divide-[var(--color-border)]">
      {rows.map((e) => (
        <li key={e.id} className="flex items-center gap-3 px-4 py-2.5">
          <span className="min-w-0 flex-1">
            {e.url ? (
              <a href={e.url} target="_blank" rel="noreferrer" className="block truncate text-sm text-[var(--color-text-primary)] hover:underline">{e.title}</a>
            ) : (
              <span className="block truncate text-sm text-[var(--color-text-primary)]">{e.title}</span>
            )}
            <span className="text-xs text-[var(--color-text-muted)]">{PERF_KIND_LABELS[e.kind]} · {compactTR(e.views)}</span>
          </span>
          <span className="text-sm tabular-nums text-[var(--color-text-secondary)]">{kat(e.ratio)}</span>
        </li>
      ))}
    </ul>
  );
}

export function WhatWorksView({ data, accuracy }: { data: WhatWorks; accuracy: ForecastAccuracy | null }) {
  return (
    <div className="space-y-6">
      <p className="text-xs text-[var(--color-text-muted)]">
        Son bir yılın {data.total} içeriği ({MIN_AGE_DAYS} günden yeni olanlar ve canlı yayınlar hariç). Kat: içeriğin izlenmesi,
        aynı formatın ortanca izlenmesine bölünür. &quot;Tuttu&quot;: {HIT_RATIO} kat ve üstü.
      </p>

      <div className="grid gap-2 md:grid-cols-2">
        <Panel>
          <PanelHeader title="Tutan" count={data.works.length} hint="Ortalamanın belirgin üstünde kalan konu ve türler" />
          <GroupRows rows={data.works} tone="success" empty="Henüz belirgin öne çıkan konu yok." />
        </Panel>
        <Panel>
          <PanelHeader title="Tutmayan" count={data.fails.length} hint="Ortalamanın belirgin altında kalan konu ve türler" />
          <GroupRows rows={data.fails} tone="error" empty="Belirgin geride kalan konu yok." />
        </Panel>
      </div>

      <Panel>
        <PanelHeader title="Formatlar" hint="Her formatın ortanca izlenmesi; tutan ve tutmayan oranı" />
        <ul className="divide-y divide-[var(--color-border)]">
          {data.formats.map((f) => (
            <li key={f.kind} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm">
              <span className="min-w-0 flex-1 text-[var(--color-text-primary)]">{f.label}</span>
              <span className="tabular-nums text-[var(--color-text-secondary)]">{f.count} içerik · ortanca {compactTR(Math.round(f.medianViews))}</span>
              <span className="tabular-nums text-[var(--color-text-muted)]">{pct(f.hitRate)} tuttu · {pct(f.flopRate)} tutmadı</span>
            </li>
          ))}
        </ul>
      </Panel>

      <div className="grid gap-2 md:grid-cols-2">
        <Panel>
          <PanelHeader title="En iyiler" hint={`Son ${EXAMPLE_DAYS} gün, formatına göre`} />
          {data.best.length ? <ExampleRows rows={data.best} /> : <PanelEmpty>Son {EXAMPLE_DAYS} günde oturmuş içerik yok.</PanelEmpty>}
        </Panel>
        <Panel>
          <PanelHeader title="En kötüler" hint={`Son ${EXAMPLE_DAYS} gün, formatına göre`} />
          {data.worst.length ? <ExampleRows rows={data.worst} /> : <PanelEmpty>Son {EXAMPLE_DAYS} günde oturmuş içerik yok.</PanelEmpty>}
        </Panel>
      </div>

      <ForecastAccuracyPanel data={accuracy} />
    </div>
  );
}
