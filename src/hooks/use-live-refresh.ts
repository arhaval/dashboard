'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { hasOpenLayer } from '@/lib/overlay-history';

const MINUTE_MS = 60_000;

/**
 * Açık duran sayfayı kendiliğinden tazeler: öne gelince ve `everyMs`'de bir.
 * Arka planda ve pencere açıkken beklenir; okunan şey altından kaymasın.
 */
export function useLiveRefresh(everyMs: number, onBefore?: () => void) {
  const router = useRouter();
  const before = useRef(onBefore);
  useEffect(() => { before.current = onBefore; });

  useEffect(() => {
    let last = Date.now();
    const refresh = (minGap: number) => {
      if (document.visibilityState !== 'visible' || hasOpenLayer() || Date.now() - last < minGap) return;
      last = Date.now();
      before.current?.();
      router.refresh();
    };
    const onVisible = () => refresh(MINUTE_MS / 2);
    const timer = window.setInterval(() => refresh(everyMs), MINUTE_MS / 2);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [everyMs, router]);
}
