/**
 * "Bugün" panosunun ortak parçaları: kart kabuğu, kart başlığı, grup etiketi.
 * Odak paneli, fırsatlar, yaptıklarımız ve Görevler sayfası aynı kabuğu kullanır.
 */

export const PANEL = 'overflow-hidden surface-card';

export function PanelHead({ title, count, children }: { title: string; count?: number; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] px-4 py-3">
      <h3 className="text-[15px] font-medium text-[var(--color-text-primary)]">
        {title}
        {count != null && count > 0 && <span className="ml-2 text-xs font-normal text-[var(--color-text-muted)]">{count}</span>}
      </h3>
      {children}
    </div>
  );
}

export function GroupLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="px-4 pb-1 pt-4 text-xs font-medium text-[var(--color-text-muted)]">
      {children}
    </p>
  );
}
