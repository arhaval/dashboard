import { Info } from 'lucide-react';

/** Kart köşesindeki küçük bilgi işareti; açıklaması üzerine gelince okunur. */
export function InfoHint({ text }: { text: string }) {
  return (
    <span title={text} aria-label={text} role="img" className="flex-shrink-0 cursor-help text-[var(--color-text-muted)]">
      <Info className="h-4 w-4" aria-hidden />
    </span>
  );
}
