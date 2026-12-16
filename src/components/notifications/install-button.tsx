'use client';

import * as React from 'react';
import { Download, Share } from 'lucide-react';
import { usePwaInstall } from '@/hooks/use-pwa-install';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';

interface InstallButtonProps {
  /** Keep the text label visible on small screens (used in the profile card). */
  fullLabel?: boolean;
  /** Başlık satırında yalnız ikon (arama ve bildirimle aynı kare düğme). */
  iconOnly?: boolean;
}

export function InstallButton({ fullLabel = false, iconOnly = false }: InstallButtonProps = {}) {
  const { canInstall, isIos, isInstalled, install } = usePwaInstall();
  const [showIosGuide, setShowIosGuide] = React.useState(false);
  const labelCls = iconOnly ? 'hidden' : fullLabel ? 'inline' : 'hidden sm:inline';

  // Already installed or nothing to show
  if (isInstalled || (!canInstall && !isIos)) return null;

  if (isIos) {
    return (
      <>
        <Button
          onClick={() => setShowIosGuide(true)}
          variant="secondary" size={iconOnly ? 'md' : 'sm'} type="button" className={iconOnly ? 'w-10 px-0' : undefined}
          title="Uygulamayı kur"
          aria-label="Uygulamayı kur"
        >
          <Download className="h-4 w-4" />
          <span className={labelCls}>Uygulamayı Kur</span>
        </Button>

        {/* iOS guide modal */}
        {showIosGuide && (
          <Dialog open onClose={() => setShowIosGuide(false)} title="Ana Ekrana Ekle" description="Safari’de uygulamayı ana ekrana eklemek için:" className="sm:max-w-sm">

              <ol className="space-y-3">
                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full surface-metal text-xs font-semibold">1</span>
                  <span className="text-sm text-[var(--color-text-secondary)]">
                    Alt ortadaki{' '}
                    <Share className="inline h-4 w-4 text-[var(--color-accent)]" />{' '}
                    <strong className="text-[var(--color-text-primary)]">Paylaş</strong> butonuna dokun
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full surface-metal text-xs font-semibold">2</span>
                  <span className="text-sm text-[var(--color-text-secondary)]">
                    <strong className="text-[var(--color-text-primary)]">Ana Ekrana Ekle</strong>’ye dokun
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full surface-metal text-xs font-semibold">3</span>
                  <span className="text-sm text-[var(--color-text-secondary)]">
                    <strong className="text-[var(--color-text-primary)]">Ekle</strong>’ye dokun
                  </span>
                </li>
              </ol>
          </Dialog>
        )}
      </>
    );
  }

  return (
    <Button
      onClick={install}
      variant="secondary" size={iconOnly ? 'md' : 'sm'} type="button" className={iconOnly ? 'w-10 px-0' : undefined}
          title="Uygulamayı kur"
      aria-label="Uygulamayı kur"
    >
      <Download className="h-4 w-4" />
      <span className={labelCls}>Uygulamayı Kur</span>
    </Button>
  );
}
