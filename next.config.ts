import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  // Açık kalan uygulama yeni sürümü bununla anlar (`/api/surum`).
  env: { APP_VERSION: process.env.VERCEL_GIT_COMMIT_SHA ?? 'yerel' },
  // Proje kuralları CLAUDE.md'de; Next'in depoya kendi AGENTS.md'sini yazması kapalı.
  agentRules: false,
  // Görsel Stüdyosu sunucu çizimi: başsız Chromium paketlenmeden Node'dan yüklenir.
  serverExternalPackages: ['@sparticuz/chromium', 'playwright-core'],
  // `gorsel/` (şablon, font, zemin, logo, oyuncu fotoğrafı) public/ değil; yalnızca
  // bu iki route'un deploy paketine girer. Chromium'un sıkıştırılmış dosyaları da öyle.
  outputFileTracingIncludes: {
    // playwright-core browsers.json'u yükleme anında dinamik yolla okur; izleyici (nft) bunu
    // göremiyor ve dosya pakete girmiyordu ("Cannot find module .../browsers.json", 30 Kas 2026).
    '/api/gorsel/render': [
      './gorsel/**/*',
      './node_modules/@sparticuz/chromium/bin/**/*',
      './node_modules/.pnpm/playwright-core@*/node_modules/playwright-core/browsers.json',
      // sharp'ın yerel kütüphanesi (libvips-cpp.so) .node dosyasından dlopen ile yüklenir; nft
      // onu da göremiyor ("libvips-cpp.so.8.18.7: cannot open shared object file", 30 Kas 2026).
      './node_modules/.pnpm/@img+sharp-libvips-linux-x64@*/node_modules/@img/sharp-libvips-linux-x64/lib/**/*',
    ],
    '/api/gorsel/varlik/[...yol]': ['./gorsel/**/*'],
  },
  // Kaldırılan sayfaların eski adresleri (yer imi, eski bildirim) boşa düşmesin.
  async redirects() {
    return [
      { source: '/nakit', destination: '/finance', permanent: false },
      { source: '/obs', destination: '/', permanent: false },
      { source: '/content/schedule', destination: '/', permanent: false },
      { source: '/matches/:path*', destination: '/', permanent: false },
    ];
  },
  experimental: {
    agentUpgrade: false,
    serverActions: {
      // Small server-action payloads (e.g. logo image in the sponsor form).
      // Large files (contracts, logo packs) upload directly to Supabase Storage.
      bodySizeLimit: '8mb',
    },
    // Client-side Router Cache: keep visited/prefetched pages for a short window
    // so re-navigating (and back/forward) is instant instead of refetching every
    // click. Mutations still call revalidatePath to bust the cache.
    staleTimes: {
      dynamic: 30,  // dynamic pages stay fresh in the client cache for 30s
      static: 180,
    },
  },
};

export default nextConfig;
