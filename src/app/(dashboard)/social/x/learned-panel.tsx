/** Masanın kendi tweet'lerimizden öğrendikleri ve sıralamasının isabeti. */

import { InfoHint } from '@/components/ui/info-hint';
import { Panel, PanelHeader } from '@/components/ui/panel';
import { formatRatio } from '@/lib/what-works';
import type { XForecastLevel } from '@/lib/x-forecast';
import type { XLearned } from '@/services/x-desk.service';

const LEVEL_LABEL: Record<XForecastLevel, string> = { strong: 'Öne çıkardıkları', medium: 'Ortada bıraktıkları', weak: 'Alt sıraya koydukları' };
const INFO = 'Masa her tweet\'i yalnız ondan önceki tweet\'lere bakarak puanlar, sonra gerçek sonuçla karşılaştırır. Tuttu: o günlerdeki ortanca tweet\'in en az 1,2 katı görüntülenme. Maç duyuruları, yanıtlar ve çekilişler sayılmaz.';

export function LearnedPanel({ learned }: { learned: XLearned | null }) {
  if (!learned) return null;
  const { accuracy, lessons, sample } = learned;
  const tested = accuracy.reduce((n, a) => n + a.count, 0);
  return (
    <Panel>
      <PanelHeader title="Masa ne öğrendi" hint={`${sample} tweet'ten; her gece yeni sonuçlarla yenilenir`} actions={<InfoHint text={INFO} />} />
      <div className="grid gap-x-8 gap-y-6 px-4 py-4 lg:grid-cols-2">
        {tested > 0 && (
          <section>
            <h4 className="text-[13px] text-[var(--color-text-muted)]">Kaçı tuttu · son {tested} haber türü tweet, sıralamasına göre</h4>
            <dl className="mt-3 grid grid-cols-3 gap-3">
              {accuracy.map((a) => (
                <div key={a.level}>
                  <dd className="text-[22px] leading-none tabular-nums text-[var(--color-text-primary)]">%{a.worked}</dd>
                  <dt className="mt-1.5 text-xs text-[var(--color-text-muted)]">{LEVEL_LABEL[a.level]}</dt>
                </div>
              ))}
            </dl>
          </section>
        )}
        <section>
          <h4 className="text-[13px] text-[var(--color-text-muted)]">Hangi anlatım tutuyor · ortanca tweet&apos;in katı</h4>
          <ul className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            {lessons.map((l) => (
              <li key={l.label} className="flex items-baseline justify-between gap-2">
                <span className="text-[var(--color-text-secondary)]">{l.label}</span>
                <span className={`tabular-nums ${l.works ? 'text-[var(--color-success)]' : 'text-[var(--color-warning)]'}`}>{formatRatio(l.ratio)}</span>
              </li>
            ))}
            {lessons.length === 0 && <li className="text-[var(--color-text-muted)]">Belirgin fark yaratan anlatım yok.</li>}
          </ul>
        </section>
      </div>
    </Panel>
  );
}
