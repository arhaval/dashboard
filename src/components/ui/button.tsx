/**
 * Button Component
 * Base button primitive following the design system
 */

import * as React from 'react';
import { cn } from '@/lib/utils';

const baseStyles = [
  'inline-flex items-center justify-center',
  'font-medium transition',
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-text-secondary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg-primary)]',
  'disabled:pointer-events-none disabled:opacity-50',
].join(' ');

// Ana eylem metalik ve renksizdir; yeşil yalnız veri ve durum rengidir.
const variants = {
  default: [
    'surface-metal font-semibold',
    'hover:brightness-110',
  ].join(' '),
  secondary: [
    'surface-control text-[var(--color-text-primary)]',
    'hover:border-[var(--color-border-hover)] hover:brightness-125',
  ].join(' '),
  outline: [
    'surface-control text-[var(--color-text-primary)]',
    'hover:border-[var(--color-border-hover)] hover:brightness-125',
  ].join(' '),
  ghost: [
    'bg-transparent text-[var(--color-text-secondary)]',
    'hover:bg-white/[0.06] hover:text-[var(--color-text-primary)]',
  ].join(' '),
  // Satır içi silme: kırmızı yazı/ikon, dolgu yalnız üzerine gelince
  danger: 'bg-transparent text-[var(--color-error)] hover:bg-[var(--color-error-muted)]',
  destructive: [
    'bg-[var(--color-error-solid)] text-white',
    'hover:opacity-90',
  ].join(' '),
};

const sizes = {
  xs: 'h-8 gap-1.5 px-2.5 text-xs rounded-[8px]',         // 32px — satır içi
  sm: 'h-9 gap-1.5 px-3 text-[13px] rounded-[var(--radius-md)]',   // 36px — min for secondary
  md: 'h-10 gap-2 px-4 text-sm rounded-[var(--radius-md)]',      // 40px
  lg: 'h-12 gap-2 px-6 text-base rounded-[var(--radius-md)]',    // 48px — primary CTA
  icon: 'h-11 w-11 rounded-[var(--radius-md)]',                     // 44px — WCAG touch target
  'icon-sm': 'h-8 w-8 flex-shrink-0 rounded-[8px]',        // 32px — satır içi ikon
};

export type ButtonVariant = keyof typeof variants;
export type ButtonSize = keyof typeof sizes;

/** Düğme gibi görünen bağlantılar için: <Link className={buttonClass({ variant: 'secondary' })}> */
export function buttonClass({ variant = 'default', size = 'md', className }: {
  variant?: ButtonVariant; size?: ButtonSize; className?: string;
} = {}) {
  return cn(baseStyles, variants[variant], sizes[size], className);
}

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'default',
      size = 'md',
      isLoading = false,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        className={buttonClass({ variant, size, className })}
        disabled={disabled || isLoading}
        {...props}
      >
        {isLoading ? (
          <>
            <svg
              className="mr-2 h-4 w-4 animate-spin"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            Yükleniyor…
          </>
        ) : (
          children
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';

export { Button };
