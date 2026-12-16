import Link from 'next/link';
import { cn } from '@/lib/utils';

const chipClass = (active: boolean, className?: string) => cn(
  'inline-flex h-8 flex-shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] transition disabled:opacity-50',
  active ? 'surface-metal' : 'surface-control rounded-full text-[var(--color-text-secondary)] hover:border-[var(--color-border-hover)] hover:text-[var(--color-text-primary)]',
  className
);

function Inner({ active, count, children }: { active: boolean; count?: number; children: React.ReactNode }) {
  return <>{children}{count !== undefined && <span className={active ? 'opacity-60' : 'text-[var(--color-text-muted)]'}>{count}</span>}</>;
}

/** Filtre hapı. Seçili olan metalik; yanında isteğe bağlı sayı. */
export function FilterChip({ active, count, className, children, ...props }:
  React.ButtonHTMLAttributes<HTMLButtonElement> & { active: boolean; count?: number }) {
  return (
    <button type="button" aria-pressed={active} className={chipClass(active, className)} {...props}>
      <Inner active={active} count={count}>{children}</Inner>
    </button>
  );
}

/** Aynı hap, adres değiştiren hâli (sunucu sayfaları için). */
export function FilterLink({ href, active, count, children }: { href: string; active: boolean; count?: number; children: React.ReactNode }) {
  return (
    <Link href={href} aria-current={active ? 'page' : undefined} className={chipClass(active)}>
      <Inner active={active} count={count}>{children}</Inner>
    </Link>
  );
}
