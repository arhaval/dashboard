/**
 * Offline Page
 * Shown by service worker when user is offline and no cached version exists
 */

import { WifiOff } from 'lucide-react';
import Link from 'next/link';
import { buttonClass } from '@/components/ui/button';

export const metadata = {
  title: 'Çevrimdışı | Arhaval',
};

export default function OfflinePage() {
  return (
    <div
      className="min-h-dvh flex flex-col items-center justify-center px-6 text-center bg-[var(--color-bg-primary)]"
    >
      {/* Icon */}
      <div
        className="mb-6 flex h-20 w-20 items-center justify-center rounded-[var(--radius-lg)] text-4xl bg-[var(--color-bg-tertiary)] border border-[var(--color-border)]"
      >
        <WifiOff className="h-6 w-6 text-[var(--color-text-secondary)]" />
      </div>

      <h1
        className="text-2xl mb-2 text-[var(--color-text-primary)]"
      >
        Bağlantı Yok
      </h1>

      <p className="text-sm mb-8 max-w-xs leading-relaxed text-[var(--color-text-muted)]">
        İnternet bağlantın yok. Daha önce ziyaret ettiğin sayfalar önbellekten gösterilebilir,
        ancak yeni verilere erişmek için bağlantı gerekiyor.
      </p>

      <Link
        href="/"
        className={buttonClass({ variant: 'default', size: 'md' })}
      >
        Tekrar Dene
      </Link>
    </div>
  );
}
