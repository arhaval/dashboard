'use client';

import { useCallback, useSyncExternalStore } from 'react';

/**
 * Ekran genişliği gibi bir koşul tutuyor mu. Sunucuda ve ilk çizimde
 * `fallback` döner; tarayıcıda gerçek değere geçer.
 */
export function useMediaQuery(query: string, fallback = true): boolean {
  const subscribe = useCallback((onChange: () => void) => {
    const list = window.matchMedia(query);
    list.addEventListener('change', onChange);
    return () => list.removeEventListener('change', onChange);
  }, [query]);
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => fallback);
}
