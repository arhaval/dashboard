'use client';

/**
 * Dashboard Error Boundary
 * Catches runtime errors in any dashboard route
 */

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { AlertTriangle } from 'lucide-react';
import { kindOfError } from '@/lib/action-error';
import { reloadApp } from '@/lib/app-update';

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const kind = kindOfError(error);
  useEffect(() => {
    console.error('Dashboard error:', error);
    // Sayfa eski sürümde kalmış: yenilemek çözer, kişiye iş düşmesin.
    if (kind === 'stale') reloadApp();
  }, [error, kind]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="flex max-w-md flex-col items-center text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-error-muted)]">
          <AlertTriangle className="h-6 w-6 text-[var(--color-error)]" />
        </div>
        <h2 className="mb-2 text-lg font-medium text-[var(--color-text-primary)]">
          {kind === 'network' ? 'Bağlantı koptu' : kind === 'stale' ? 'Panel güncellendi' : 'Bir hata oluştu'}
        </h2>
        <p className="mb-6 text-sm text-[var(--color-text-muted)]">
          {kind === 'network' ? 'İnternet gelince tekrar dene.' : kind === 'stale' ? 'Sayfa yenileniyor.' : 'Sayfa açılamadı, tekrar dene.'}
        </p>
        <Button onClick={kind === 'stale' ? () => window.location.reload() : reset}>Tekrar dene</Button>
      </div>
    </div>
  );
}
