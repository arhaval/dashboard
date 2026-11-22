/**
 * Avatar.
 *
 * Aynı "resim varsa göster, yoksa baş harfler" mantığı panelde üç ayrı yerde
 * elden yazılmıştı (header, ekip kartı, atama listeleri) ve üçü de birbirinden
 * birkaç piksel farklıydı — CLAUDE.md'nin "eksik primitif her sayfada yeniden
 * icat edilir" dediği durumun tam örneği. Tek yer burası.
 *
 * `next/image` kullanılmıyor: avatar kaynağı Supabase Storage'ın public URL'i,
 * çalışma anında belli oluyor ve boyutu zaten 256px'e sabitli. Uzak alan adını
 * next.config'e eklemek bu kazanç için gereksiz bir bağ olurdu.
 */

import { cn } from '@/lib/utils';

export type AvatarSize = 'sm' | 'md' | 'lg' | 'xl';

const SIZE_CLASS: Record<AvatarSize, string> = {
  sm: 'h-7 w-7 text-[10px]',
  md: 'h-8 w-8 text-xs',
  lg: 'h-12 w-12 text-base',
  xl: 'h-20 w-20 text-xl',
};

/**
 * Baş harfler — tek kaynak.
 *
 * Boş/tek kelimelik adlarda patlamamalı: "" → "?", "Ada" → "AD" değil "A".
 * Eski kopyalar `name.split(' ').map(n => n[0])` yazıyordu ve ad çift boşluk
 * içerdiğinde `undefined` üretip "UNDEFINED" basıyordu.
 */
export function initials(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function Avatar({
  src,
  name,
  size = 'md',
  className,
  /** Çerçeve rengi — ekip kartında role göre değişiyor. */
  ringColor,
}: {
  src?: string | null;
  name: string | null | undefined;
  size?: AvatarSize;
  className?: string;
  ringColor?: string;
}) {
  const label = name?.trim() || 'İsimsiz';

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full',
        'bg-[var(--color-accent-muted)] font-semibold text-[var(--color-accent)]',
        'select-none',
        SIZE_CLASS[size],
        className
      )}
      style={ringColor ? { border: `1.5px solid ${ringColor}`, color: ringColor } : undefined}
      // Resim yüklenemezse baş harfler görünmez kalmasın diye başlık her zaman var.
      title={label}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={label} className="h-full w-full object-cover" />
      ) : (
        initials(name)
      )}
    </span>
  );
}
