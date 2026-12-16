import { Badge } from '@/components/ui/badge';
import { CheckToggle } from '@/components/ui/check-toggle';
import { Input } from '@/components/ui/input';
import { formatCurrency } from '@/lib/utils';

/** Ekranın ihtiyacı kadarı: müşteriye kesilen tutar tarayıcıya gönderilmez. */
export interface PayableLine {
  id: string;
  title: string;
  /** "Yayın · 12 Ara · Sangal" */
  detail: string;
  cost: number | null;
  draft: boolean;
}

interface PayableRowProps {
  line: PayableLine;
  checked: boolean;
  disabled: boolean;
  price: string;
  onToggle: () => void;
  onPrice: (value: string) => void;
}

/** Tek iş satırı. Taslağın ücreti düzeltilebilir, onaylınınki kilitlidir. */
export function PayableRow({ line, checked, disabled, price, onToggle, onPrice }: PayableRowProps) {
  return (
    <li className="flex items-center gap-3 px-4 py-2.5">
      <CheckToggle checked={checked} label={`${line.title} seç`} disabled={disabled} onClick={onToggle} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-[var(--color-text-primary)]">{line.title}</p>
        <p className="truncate text-xs text-[var(--color-text-muted)]">{line.detail}</p>
      </div>
      {line.draft ? (
        <Input type="number" min="0" inputMode="decimal" value={price} placeholder="Ücret" disabled={disabled}
          aria-label={`${line.title} ücreti`} className="w-24 text-right tabular-nums" onChange={(e) => onPrice(e.target.value)} />
      ) : (
        <>
          <Badge tone="info">Onaylı</Badge>
          <span className="w-24 pr-3 text-right text-sm tabular-nums text-[var(--color-text-primary)]">{formatCurrency(line.cost ?? 0)}</span>
        </>
      )}
    </li>
  );
}
