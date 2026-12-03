/**
 * Sıra numarası — "01", "02"… Öncelik sırası olan listelerde satırın başında.
 *   n verilmezse (undefined) hiçbir şey çizmez; liste numarasız kullanılır.
 *   n = null boş bir sütun bırakır: numarasız satırlar numaralılarla hizalanır.
 * `toneClass` numarayı renklendirir (geciken iş kırmızı vb.).
 */

import { cn } from '@/lib/utils';

export function RowIndex({ n, toneClass }: { n?: number | null; toneClass?: string }) {
  if (n === undefined) return null;
  return (
    <span
      className={cn(
        'mt-[3px] w-5 flex-shrink-0 font-mono text-xs tabular-nums',
        toneClass ?? 'text-[var(--color-text-muted)]'
      )}
      aria-hidden
    >
      {n === null ? '' : String(n).padStart(2, '0')}
    </span>
  );
}
