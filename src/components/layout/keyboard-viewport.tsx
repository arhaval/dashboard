'use client';

/**
 * Telefonda klavye açılınca görünen alanı CSS'e bildirir (kurallar globals.css,
 * data-keyboard). iOS klavye açılınca sayfayı küçültmez, yukarı iter: kabuğun
 * başlığı ekrandan çıkıyor, formun altı klavyenin arkasında kalıyor ve klavye
 * kapanınca kabuk bazen kaymış hâlde takılıyordu.
 */

import { useEffect } from 'react';

/** Bundan küçük fark klavye değildir (tarayıcı çubuğu, öneri şeridi). */
const KEYBOARD_MIN_PX = 150;

const isTyping = () => document.activeElement?.matches('input, textarea, select, [contenteditable="true"]') ?? false;

export function KeyboardViewport() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport || !window.matchMedia('(pointer: coarse)').matches) return;
    const root = document.documentElement;
    // Klavyesiz en büyük yükseklik; Android klavyede innerHeight'ı da küçültebilir.
    let full = viewport.height;
    let width = viewport.width;

    const sync = () => {
      if (viewport.width !== width) { width = viewport.width; full = viewport.height; }
      full = Math.max(full, viewport.height);
      const open = isTyping() && full - viewport.height > KEYBOARD_MIN_PX;
      const wasOpen = root.hasAttribute('data-keyboard');

      if (!open) {
        root.removeAttribute('data-keyboard');
        if (wasOpen) window.scrollTo(0, 0);
        return;
      }
      root.style.setProperty('--viewport-top', `${viewport.offsetTop}px`);
      root.style.setProperty('--viewport-height', `${viewport.height}px`);
      root.setAttribute('data-keyboard', '');
      if (!wasOpen) requestAnimationFrame(() => document.activeElement?.scrollIntoView({ block: 'center' }));
    };

    viewport.addEventListener('resize', sync);
    viewport.addEventListener('scroll', sync);
    return () => {
      viewport.removeEventListener('resize', sync);
      viewport.removeEventListener('scroll', sync);
      root.removeAttribute('data-keyboard');
    };
  }, []);

  return null;
}
