import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

/** İşaretleme kutusu (görev, plan satırı, yetki): yerleşik onay kutusuyla aynı görünüm. `label` zorunlu. */
export function CheckToggle({ checked, label, className, ...props }:
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & { checked: boolean; label: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      title={label}
      className={cn(
        'flex h-[18px] w-[18px] flex-shrink-0 items-center justify-center rounded-[5px] border transition-colors disabled:opacity-50',
        checked
          ? 'border-white bg-[var(--color-text-primary)] text-[var(--color-bg-primary)]'
          : 'border-[var(--color-border-hover)] bg-[var(--color-surface-sunken)] hover:border-[var(--color-text-muted)]',
        className
      )}
      {...props}
    >
      {checked && <Check className="h-3 w-3" strokeWidth={3} />}
    </button>
  );
}
