'use client';

import { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

export const PAGE_ACTION_SLOT = 'sayfa-eylemi';
const abone = () => () => {};

/**
 * İçerideki istemci bileşeninin ana düğmesini sayfa başlığına taşır; böylece her
 * sayfada ana eylem aynı yerde durur. Sayfa `PageShell` içinde olmalı.
 */
export function PageAction({ children }: { children: React.ReactNode }) {
  const slot = useSyncExternalStore(abone, () => document.getElementById(PAGE_ACTION_SLOT), () => null);
  return slot && createPortal(children, slot);
}
