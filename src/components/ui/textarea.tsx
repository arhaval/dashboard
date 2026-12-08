/**
 * Textarea Component
 * Çok satırlı yazı alanı; Input ile aynı görünüm (kenar, odak halkası, hata rengi).
 */

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(({ className, error, ...props }, ref) => (
  <textarea
    className={cn(
      'flex min-h-20 w-full resize-y',
      'rounded-[var(--radius-md)] border bg-[var(--color-bg-secondary)]',
      'px-3 py-2 text-sm leading-relaxed',
      'text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)]',
      'transition-colors',
      'focus-visible:outline-none focus-visible:border-[var(--color-accent)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent-muted)]',
      'disabled:cursor-not-allowed disabled:opacity-50',
      error ? 'border-[var(--color-error)]' : 'border-[var(--color-border)] hover:border-[var(--color-border-hover)]',
      className,
    )}
    ref={ref}
    {...props}
  />
));

Textarea.displayName = 'Textarea';

export { Textarea };
