'use client';

import { useCallback, useTransition } from 'react';
import { unstable_rethrow } from 'next/navigation';
import { reportActionError } from '@/lib/app-update';

/**
 * `useTransition`'ın sunucu işlemi çağıran hâli. Düz `useTransition`'da istek
 * yarıda kalınca (internet koptu, panel güncellendi) bütün sayfa hata ekranına
 * düşüyor, formdaki yazı gidiyordu. Burada sayfa yerinde kalır, uyarı çıkar.
 */
export function useActionTransition(): [boolean, (action: () => void | Promise<unknown>) => void] {
  const [pending, start] = useTransition();
  const run = useCallback((action: () => void | Promise<unknown>) => {
    start(async () => {
      try {
        await action();
      } catch (error) {
        unstable_rethrow(error); // yönlendirme hata değildir
        reportActionError(error);
      }
    });
  }, [start]);
  return [pending, run];
}
