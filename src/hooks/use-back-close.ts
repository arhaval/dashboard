'use client';

import { useEffect, useId, useRef } from 'react';
import { LOAD_ID, closeLayer, openLayer } from '@/lib/overlay-history';

/** Kapanmayı reddeden pencere (ör. kayıt sürerken) bu süre sonunda yeniden kaydedilir. */
const STILL_OPEN_MS = 100;

/** Telefonun geri hareketi, açık pencereyi kapatır; sayfadan çıkarmaz. */
export function useBackClose(open: boolean, onClose: () => void) {
  const id = `${useId()}${LOAD_ID}`;
  const close = useRef(onClose);
  const pendingRelease = useRef<number | undefined>(undefined);
  useEffect(() => { close.current = onClose; });

  useEffect(() => {
    if (!open) return;
    let active = true;
    window.clearTimeout(pendingRelease.current);
    const add = () => openLayer(id, () => {
      close.current();
      window.setTimeout(() => { if (active) add(); }, STILL_OPEN_MS);
    });
    add();
    return () => {
      active = false;
      // Geliştirmede etki iki kez çalışır; hemen geri açılırsa kayıt korunur.
      pendingRelease.current = window.setTimeout(() => closeLayer(id), 0);
    };
  }, [open, id]);
}
