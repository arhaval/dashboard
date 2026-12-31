'use client';

/**
 * Telefonda GÖRÜNEN alanı CSS'e bildirir (kurallar globals.css).
 *
 * İki ayrı iş:
 *
 * 1. `data-viewport` — HER ZAMAN yazılır. Kabuk `fixed inset-0`, yani YERLEŞİM
 *    alanını kaplar; iOS'ta adres çubuğu açıkken yerleşim alanı görünen
 *    alandan UZUNDUR. Kabuğun altı ekranın dışında kalıyordu: alt sekme
 *    çubuğu, sayfaların yapışkan eylem şeridi ("Onayla ve öde") ve pencere
 *    düğmeleri görünmüyordu — her şey fixed olduğu için kaydırıp da
 *    getirilemiyordu (31 Ara 2026). Ana ekrana eklenen uygulamada
 *    kesilmenin nedeni başkadır: bkz. ui/layer-portal.tsx.
 *
 * 2. `data-keyboard` — yalnız klavye açıkken. iOS klavye açılınca sayfayı
 *    küçültmez, yukarı iter: kabuğun başlığı ekrandan çıkıyor, formun altı
 *    klavyenin arkasında kalıyor ve klavye kapanınca kabuk bazen kaymış
 *    hâlde takılıyordu.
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

      // Görünen alan her durumda bildirilir — klavye kapalıyken de. Adres
      // çubuğu açıkken kabuğun altı ekranın dışında kalıyordu.
      root.style.setProperty('--viewport-top', `${viewport.offsetTop}px`);
      root.style.setProperty('--viewport-height', `${viewport.height}px`);
      root.setAttribute('data-viewport', '');

      if (!open) {
        root.removeAttribute('data-keyboard');
        if (wasOpen) window.scrollTo(0, 0);
        return;
      }
      root.setAttribute('data-keyboard', '');
      if (!wasOpen) requestAnimationFrame(() => document.activeElement?.scrollIntoView({ block: 'center' }));
    };

    // İlk ölçüm: eskiden yalnız olaylarla çalışıyordu, sayfa açılışında
    // hiçbir şey yazılmıyordu.
    sync();
    viewport.addEventListener('resize', sync);
    viewport.addEventListener('scroll', sync);
    return () => {
      viewport.removeEventListener('resize', sync);
      viewport.removeEventListener('scroll', sync);
      root.removeAttribute('data-keyboard');
      root.removeAttribute('data-viewport');
    };
  }, []);

  return null;
}
