/**
 * "Bugün" panosunun ortak parçaları: kart kabuğu, kart başlığı, grup etiketi.
 * Odak paneli, fırsatlar, yaptıklarımız ve Görevler sayfası aynı kabuğu kullanır.
 */

export const PANEL = 'overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)]';

export function PanelHead({ title, count, children }: { title: string; count?: number; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] px-4 py-3">
      <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
        {title}
        {count != null && count > 0 && <span className="ml-2 font-mono text-xs font-normal text-[var(--color-text-muted)]">{count}</span>}
      </h3>
      {children}
    </div>
  );
}

export function GroupLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="px-4 pb-1 pt-4 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-muted)]">
      {children}
    </p>
  );
}
