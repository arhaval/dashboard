'use client';

/**
 * Uygulama gibi dokunma: iOS Safari `user-scalable=no` ve `touch-action`
 * ayarına rağmen iki parmakla yakınlaştırmaya izin verir (erişilebilirlik
 * kararı). Ana ekran uygulamasında bu, ekranın "esnemesi" gibi hissedilir;
 * iOS'a özgü gesture olaylarını keserek engelliyoruz. Diğer tarayıcılarda
 * bu olaylar yoktur, viewport + CSS (globals.css) yeterlidir.
 */

import { useEffect } from 'react';

const IOS_GESTURE_EVENTS = ['gesturestart', 'gesturechange', 'gestureend'] as const;

export function AppGestures() {
  useEffect(() => {
    const block = (e: Event) => e.preventDefault();
    IOS_GESTURE_EVENTS.forEach((name) => document.addEventListener(name, block, { passive: false }));
    return () => IOS_GESTURE_EVENTS.forEach((name) => document.removeEventListener(name, block));
  }, []);

  return null;
}
