'use client';

/**
 * Tam ekran katmanları (pencere, arama) sayfanın kayan alanının DIŞINA, body'ye çizer.
 *
 * Kayan alanın içinde kalan `fixed` katman iOS'ta o alanın sınırında kesiliyor: haber
 * penceresinin üstü üst çubuğun, "Girdik / Girmedik" düğmeleri alt sekmelerin arkasında
 * kalmıştı (1 Oca 2027). z-index bunu çözmez.
 */

import { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

const subscribe = () => () => {};

/** Sunucuda ve ilk eşleşmede false: `document.body` henüz yok. */
export const useMounted = () => useSyncExternalStore(subscribe, () => true, () => false);

export function LayerPortal({ children }: { children: React.ReactNode }) {
  return useMounted() ? createPortal(children, document.body) : null;
}
