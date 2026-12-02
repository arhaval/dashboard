/**
 * Kartlarda takım logosu: depodaki renkli logo (/api/gorsel/varlik) ya da arhaval.com adresi.
 * Logo yoksa adın baş harfleri. Yalnız gösterim; şablona giden logo hook'ta indirilir.
 */

import type { LogoKaynagi } from '@/lib/gorsel/mac-sonucu';

const kaynakAdresi = (k: NonNullable<LogoKaynagi>) => (k.tur === 'varlik' ? `/api/gorsel/varlik/${k.yol}` : k.adres);

export function TakimLogosu({ kaynak, ad }: { kaynak: LogoKaynagi; ad: string }) {
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center">
      {kaynak ? (
        // Küçük dış logo; next/image uzak alan adı ayarı ve sunucu isteği gerektirirdi.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={kaynakAdresi(kaynak)} alt={`${ad} logosu`} className="max-h-10 max-w-10 object-contain" loading="lazy" />
      ) : (
        <span aria-hidden className="font-mono text-xs text-[var(--color-text-muted)]">{ad.slice(0, 3).toUpperCase()}</span>
      )}
    </span>
  );
}
