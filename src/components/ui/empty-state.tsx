import type { LucideIcon } from 'lucide-react';

/** Sayfanın boş hâli: ortada ikon, tek cümle başlık, ne yapılacağı ve isteğe bağlı eylem. */
export function EmptyState({ icon: Icon, title, text, children }: { icon: LucideIcon; title: string; text?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
      <span className="surface-control flex h-12 w-12 items-center justify-center text-[var(--color-text-primary)]"><Icon className="h-5 w-5" /></span>
      <p className="mt-4 text-lg text-[var(--color-text-primary)]">{title}</p>
      {text && <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-[var(--color-text-muted)]">{text}</p>}
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}
