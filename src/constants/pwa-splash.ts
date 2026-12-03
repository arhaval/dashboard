/**
 * iOS ana ekran uygulaması açılış ekranları.
 *
 * iOS, manifest'teki background_color'ı açılışta kullanmaz: eşleşen bir
 * `apple-touch-startup-image` yoksa uygulama BEYAZ ekranla açılır (webden
 * dönme hissinin en belirgini). Her iPhone ekran boyutu için koyu zeminli,
 * ortada logolu bir görsel gerekir; eşleşme media query ile birebir olmalı.
 *
 * Görseller `pnpm splash` (scripts/generate-splash.ts) ile public/splash/
 * altına üretilir; yeni bir iPhone boyutu çıkınca buraya bir satır ekleyip
 * komutu yeniden çalıştırmak yeter.
 */

export interface SplashDevice {
  /** CSS piksel (device-width × device-height, dikey). */
  width: number;
  height: number;
  /** Cihaz piksel oranı. */
  ratio: number;
}

export const SPLASH_DEVICES: SplashDevice[] = [
  { width: 440, height: 956, ratio: 3 }, // 16/17 Pro Max
  { width: 402, height: 874, ratio: 3 }, // 16/17 Pro
  { width: 420, height: 912, ratio: 3 }, // Air
  { width: 430, height: 932, ratio: 3 }, // 14 Pro Max, 15 Plus/Pro Max, 16 Plus
  { width: 393, height: 852, ratio: 3 }, // 14 Pro, 15, 15 Pro, 16
  { width: 428, height: 926, ratio: 3 }, // 12/13 Pro Max, 14 Plus
  { width: 390, height: 844, ratio: 3 }, // 12, 13, 14, 16e
  { width: 375, height: 812, ratio: 3 }, // X, XS, 11 Pro, 12/13 mini
  { width: 414, height: 896, ratio: 3 }, // XS Max, 11 Pro Max
  { width: 414, height: 896, ratio: 2 }, // XR, 11
  { width: 375, height: 667, ratio: 2 }, // SE 2/3, 8
];

/** Zemin: globals.css --color-bg-primary (açılış → ilk ekran geçişi dikişsiz). */
export const SPLASH_BACKGROUND = '#0E0E11';
/** Logonun CSS piksel genişliği. */
export const SPLASH_LOGO_SIZE = 96;

export function splashFileName(d: SplashDevice): string {
  return `splash-${d.width * d.ratio}x${d.height * d.ratio}.png`;
}

export function splashMedia(d: SplashDevice): string {
  return `(device-width: ${d.width}px) and (device-height: ${d.height}px) and (-webkit-device-pixel-ratio: ${d.ratio}) and (orientation: portrait)`;
}
