'use client';

/**
 * Uygulamanın sağlığı: işlem hatalarını uyarı olarak gösterir, telefonda açık
 * kalmış eski sürümü uygulama öne gelince yeniler. Yazı yazılmışsa ya da
 * pencere açıksa yenilemez.
 */

import * as React from 'react';
import { usePathname } from 'next/navigation';
import { ToastStack, type ToastItem } from '@/components/ui/toast';
import { kindOfError } from '@/lib/action-error';
import { NOTICE_EVENT, hasTyped, reloadApp, reportActionError, setTyped, takeNoticeAfterReload, type AppNotice } from '@/lib/app-update';
import { hasOpenLayer } from '@/lib/overlay-history';

const CHECK_GAP_MS = 60_000;

const toItem = (n: AppNotice): ToastItem => ({ id: String(Date.now()), title: n.title, body: n.body, tone: 'warning' });

async function reloadIfOutdated() {
  try {
    const res = await fetch('/api/surum', { cache: 'no-store' });
    const { version } = (await res.json()) as { version?: string };
    if (version && version !== process.env.APP_VERSION && !hasTyped() && !hasOpenLayer()) reloadApp();
  } catch {
    // Çevrimdışı ya da oturum kapalı; bir sonraki öne gelişte yeniden bakılır.
  }
}

export function AppHealth() {
  const [items, setItems] = React.useState<ToastItem[]>([]);
  const pathname = usePathname();
  React.useEffect(() => { setTyped(false); }, [pathname]);

  React.useEffect(() => {
    const show = (n: AppNotice) => setItems([toItem(n)]);
    const onNotice = (e: Event) => show((e as CustomEvent<AppNotice>).detail);
    const onInput = () => setTyped(true);
    const onRejection = (e: PromiseRejectionEvent) => {
      if (kindOfError(e.reason) === 'stale') reportActionError(e.reason);
    };
    let checkedAt = Date.now();
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || Date.now() - checkedAt < CHECK_GAP_MS) return;
      checkedAt = Date.now();
      void reloadIfOutdated();
    };
    const pending = takeNoticeAfterReload();
    if (pending) show(pending);

    window.addEventListener(NOTICE_EVENT, onNotice);
    window.addEventListener('unhandledrejection', onRejection);
    document.addEventListener('input', onInput);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener(NOTICE_EVENT, onNotice);
      window.removeEventListener('unhandledrejection', onRejection);
      document.removeEventListener('input', onInput);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return <ToastStack above items={items} onDismiss={() => setItems([])} />;
}
