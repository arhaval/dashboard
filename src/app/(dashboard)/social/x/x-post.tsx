/**
 * Bir gönderinin X'te görüneceği hâli: hesap satırı, metin, altında çağıranın
 * verdiği çubuk. Hem atılacak tweet hem haftanın tweet'i bununla çizilir.
 */

import Image from 'next/image';
import { ExternalLink } from 'lucide-react';
import { cn } from '@/lib/utils';
import { compactTR } from '@/lib/utils/formatters';

const ACCOUNT = { name: 'Arhaval', handle: '@arhavalcom' };

/** Atılmış gönderinin sayıları ve X bağlantısı; sayı gelmediyse yalnız bağlantı. */
export function PostStats({ impressions, engagements, url }: { impressions: number | null; engagements: number; url: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-[var(--color-text-muted)]">
      {impressions != null && <>
        <span><b className="font-semibold tabular-nums text-[var(--color-text-primary)]">{compactTR(impressions)}</b> görüntülenme</span>
        <span><b className="font-semibold tabular-nums text-[var(--color-text-primary)]">{compactTR(engagements)}</b> etkileşim</span>
      </>}
      <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[var(--color-text-primary)] hover:underline">
        X&apos;te aç <ExternalLink className="h-3.5 w-3.5" aria-hidden />
      </a>
    </div>
  );
}

export function XPost({ text, meta, footer, tone, size = 'md', className }: {
  text: string;
  /** Hesap adının yanında: zaman ya da durum. */
  meta?: string;
  footer?: React.ReactNode;
  /** Verilirse köşeden ışık yayılır (sayfada tek kart). */
  tone?: 'success' | 'warning' | 'muted';
  size?: 'md' | 'lg';
  className?: string;
}) {
  return (
    <article className={cn('surface-card p-4', tone && 'surface-glow', className)} data-tone={tone}>
      <div className="flex gap-3">
        <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-[var(--color-border-hover)] bg-[var(--color-backdrop)]">
          <Image src="/logo.png" alt="" width={24} height={24} className="h-6 w-6" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex min-w-0 items-baseline gap-1.5 text-sm">
            <span className="font-semibold text-[var(--color-text-primary)]">{ACCOUNT.name}</span>
            <span className="truncate text-[var(--color-text-muted)]">{ACCOUNT.handle}</span>
            {meta && <span className="flex-shrink-0 text-[var(--color-text-muted)]">· {meta}</span>}
          </p>
          <p className={cn('mt-1 whitespace-pre-wrap break-words text-[var(--color-text-primary)]',
            size === 'lg' ? 'text-[17px] leading-[1.5]' : 'text-[15px] leading-relaxed')}>
            {text}
          </p>
        </div>
      </div>
      {footer && <div className="mt-4 sm:pl-[52px]">{footer}</div>}
    </article>
  );
}
