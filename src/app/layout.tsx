/**
 * Root Layout
 * Application-wide layout with fonts and metadata
 */

import type { Metadata, Viewport } from 'next';
import { Urbanist } from 'next/font/google';
import './globals.css';
import { ServiceWorkerRegister } from '@/components/notifications/service-worker-register';
import { AppGestures } from '@/components/layout/app-gestures';
import { AppHealth } from '@/components/layout/app-health';
import { KeyboardViewport } from '@/components/layout/keyboard-viewport';
import { SPLASH_DEVICES, splashFileName, splashMedia } from '@/constants/pwa-splash';

// Tek aile: Urbanist (geometrik, ince). latin-ext şart: ğ, ş, İ, ı orada.
// Rakamlar da bu yazıyla; hizayı `tabular-nums` sağlar.
const urbanist = Urbanist({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-urbanist',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'Arhaval Yönetim Paneli',
    template: '%s | Arhaval',
  },
  description: 'Ekip yönetimi, iş takibi, ödemeler ve finansal işlemler için dahili yönetim paneli.',
  manifest: '/manifest.json',
  icons: {
    icon: '/icons/icon-192.png',
    apple: '/icons/icon-192.png',
    shortcut: '/icons/icon-192.png',
  },
  robots: {
    index: false,
    follow: false,
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Arhaval',
    // Açılışta beyaz ekran yerine koyu zemin + logo (bkz. constants/pwa-splash).
    startupImage: SPLASH_DEVICES.map((d) => ({ url: `/splash/${splashFileName(d)}`, media: splashMedia(d) })),
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // Uygulama gibi: yakınlaştırma yok (iOS'ta input odağında da büyümez).
  minimumScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#060708',
  colorScheme: 'dark',
  viewportFit: 'cover', // iOS notch support
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="tr"
      className={urbanist.variable}
    >
      <body className="min-h-dvh antialiased">
        <ServiceWorkerRegister />
        <AppGestures />
        <KeyboardViewport />
        <AppHealth />
        {children}
      </body>
    </html>
  );
}
