import { cn } from '@/lib/utils';

/** Filtre hapı. Seçili olan metalik; yanında isteğe bağlı sayı. */
export function FilterChip({ active, count, className, children, ...props }:
  React.ButtonHTMLAttributes<HTMLButtonElement> & { active: boolean; count?: number }) {
  return (
    <button type="button" aria-pressed={active}
      className={cn(
        'inline-flex h-8 flex-shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs transition disabled:opacity-50',
        active ? 'surface-metal font-semibold' : 'surface-control rounded-full text-[var(--color-text-secondary)] hover:border-[var(--color-border-hover)] hover:text-[var(--color-text-primary)]',
        className
      )}
      {...props}>
      {children}
      {count !== undefined && <span className={active ? 'opacity-60' : 'text-[var(--color-text-muted)]'}>{count}</span>}
    </button>
  );
}
