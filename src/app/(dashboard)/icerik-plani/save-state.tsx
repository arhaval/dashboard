import type { SaveStatus } from '@/hooks/use-autosave';
import { Button } from '@/components/ui/button';

const TEXT: Record<SaveStatus, string> = {
  IDLE: 'Otomatik kaydedilir', DIRTY: 'Yazılıyor…', SAVING: 'Kaydediliyor…', SAVED: 'Kaydedildi', ERROR: 'Kaydedilemedi',
};

/** Otomatik kayıt göstergesi; hata varsa yeniden dene düğmesi. */
export function SaveState({ status, error, onRetry }: { status: SaveStatus; error?: string | null; onRetry?: () => void }) {
  if (status !== 'ERROR') {
    return <span role="status" className="text-[11px] text-[var(--color-text-muted)]">{TEXT[status]}</span>;
  }
  return (
    <span role="alert" className="text-[11px] text-[var(--color-error)]">
      {error ?? TEXT.ERROR}
      {onRetry && <Button type="button" onClick={onRetry} variant="ghost" size="sm" className="ml-2">Yeniden dene</Button>}
    </span>
  );
}
