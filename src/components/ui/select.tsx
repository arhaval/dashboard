/**
 * Select Component
 * Base select primitive following the design system
 */

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: boolean;
}

const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, error, children, ...props }, ref) => {
    return (
      <select
        className={cn(
          'flex h-10 w-full',
          'rounded-[var(--radius-md)] border bg-[var(--color-surface-sunken)]',
          'select-arrow appearance-none py-2 pl-3 pr-9 text-sm',
          'text-[var(--color-text-primary)]',
          'transition-colors',
          'focus-visible:outline-none focus-visible:border-[var(--color-text-secondary)] focus-visible:ring-2 focus-visible:ring-white/10',
          'disabled:cursor-not-allowed disabled:opacity-50',
          error
            ? 'border-[var(--color-error)]'
            : 'border-[var(--color-border)] hover:border-[var(--color-border-hover)]',
          className
        )}
        ref={ref}
        {...props}
      >
        {children}
      </select>
    );
  }
);

Select.displayName = 'Select';

export { Select };
