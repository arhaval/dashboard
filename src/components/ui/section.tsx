import * as React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Bölüm başlığı.
 *
 * Panelde iki ayrı başlık deseni yan yana yaşıyordu: sayfa ortasında elle
 * elle yazılmış küçük etiket kopyaları ve kart içinde
 * CardTitle. Aynı sayfada iki farklı başlık dili olunca bölümler birbirinin
 * devamı gibi okunmuyor.
 *
 * Tek desen: beyaz kısa başlık, yanında soluk ipucu, sağda isteğe bağlı bağlantı.
 */
export function SectionHeader({
  title,
  hint,
  action,
  className,
}: {
  title: string;
  /** Başlığın yanında duran ikincil bilgi — ay adı, tarih aralığı. */
  hint?: string;
  action?: { label: string; href: string };
  className?: string;
}) {
  return (
    <div className={cn('mb-3 flex items-baseline justify-between gap-4', className)}>
      <h2 className="text-[17px] font-medium text-[var(--color-text-primary)]">
        {title}
        {hint && (
          <span className="ml-2 text-[13px] font-medium text-[var(--color-text-muted)]">
            · {hint}
          </span>
        )}
      </h2>
      {action && (
        <Link
          href={action.href}
          className="flex shrink-0 items-center gap-1 text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
        >
          {action.label}
          <ArrowRight className="h-3 w-3" />
        </Link>
      )}
    </div>
  );
}

/**
 * Bölüm: başlık + içerik, aralarında sabit boşluk.
 *
 * Dikey ritim burada tek yerden geliyor. Eskiden her bölüm kendi `mt-6`
 * ya da `mt-8`ini yazıyordu; aralar 24 ile 32 piksel arasında geziniyordu ve
 * sayfa düzensiz hissettiriyordu.
 */
export function Section({
  title,
  hint,
  action,
  children,
}: {
  title: string;
  hint?: string;
  action?: { label: string; href: string };
  children: React.ReactNode;
}) {
  return (
    <section className="mb-8 last:mb-0">
      <SectionHeader title={title} hint={hint} action={action} />
      {children}
    </section>
  );
}
