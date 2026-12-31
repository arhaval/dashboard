'use client';

/**
 * Ödenecekler: bir kişinin ödenmemiş işleri. İşaretle, eksik ücreti yaz,
 * topluca onayla ya da onaylayıp ödendi işaretle. Kurallar `lib/payables.ts`.
 */

import * as React from 'react';
import { useActionTransition } from '@/hooks/use-action-transition';
import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CheckToggle } from '@/components/ui/check-toggle';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { cn, formatCurrency } from '@/lib/utils';
import { MAX_SETTLE_ITEMS, hasPrice } from '@/lib/payables';
import { PayableRow, type PayableLine } from './payable-row';
import { settleWorkItems } from './actions';

interface PayablesBoardProps {
  userId: string;
  name: string;
  lines: PayableLine[];
}

interface ResultMessage { ok: boolean; text: string }

/** Sonuç mesajı burada durur: kişinin bütün işleri ödenince liste başka kişiye geçer, mesaj kaybolmasın. */
export function PayablesBoard(props: PayablesBoardProps) {
  const [message, setMessage] = React.useState<ResultMessage | null>(null);
  return (
    <>
      {message && (
        <p role="status" className={cn('mb-3 rounded-[var(--radius-md)] px-4 py-3 text-sm',
          message.ok ? 'bg-[var(--color-success-muted)] text-[var(--color-success)]' : 'bg-[var(--color-error-muted)] text-[var(--color-error)]')}>
          {message.text}
        </p>
      )}
      <PersonBoard key={props.userId} {...props} onResult={setMessage} />
    </>
  );
}

function PersonBoard({ userId, name, lines, onResult }: PayablesBoardProps & { onResult: (m: ResultMessage | null) => void }) {
  const router = useRouter();
  const [selected, setSelected] = React.useState<ReadonlySet<string>>(new Set());
  const [prices, setPrices] = React.useState<Record<string, string>>({});
  const [bulkPrice, setBulkPrice] = React.useState('');
  const [confirming, setConfirming] = React.useState(false);
  const [pending, start] = useActionTransition();

  const costOf = (l: PayableLine) => Number(prices[l.id] ?? l.cost ?? 0);
  const selectable = lines.slice(0, MAX_SETTLE_ITEMS);
  // Kayıt yenilenince listeden düşen iş seçimde kalmasın.
  const chosen = lines.filter((l) => selected.has(l.id));
  const total = chosen.reduce((s, l) => s + costOf(l), 0);
  const unpriced = chosen.filter((l) => !hasPrice(costOf(l)));
  const drafts = chosen.filter((l) => l.draft).length;
  const allSelected = selectable.length > 0 && selectable.every((l) => selected.has(l.id));

  const toggle = (id: string) => setSelected((prev) => {
    const next = new Set(prev);
    if (!next.delete(id)) next.add(id);
    return next;
  });

  const fillUnpriced = () => {
    if (!hasPrice(Number(bulkPrice))) return;
    setPrices((prev) => ({ ...prev, ...Object.fromEntries(unpriced.map((l) => [l.id, bulkPrice])) }));
    setBulkPrice('');
  };

  const run = (pay: boolean) => start(async () => {
    onResult(null);
    const res = await settleWorkItems({ userId, pay, lines: chosen.map((l) => ({ id: l.id, cost: costOf(l) })) })
      .catch(() => ({ success: false, error: 'Bağlantı koptu. Sayfayı yenileyip son durumu kontrol et.' }));
    setConfirming(false);
    if (res.success) {
      setSelected(new Set());
      setPrices({});
    }
    onResult(res.success
      ? { ok: true, text: pay ? `${name}: ${formatCurrency(total)} ödendi olarak işlendi.` : `${name}: ${drafts} iş onaylandı.` }
      : { ok: false, text: res.error ?? 'İşlem tamamlanamadı.' });
    router.refresh();
  });

  return (
    <div className="surface-card overflow-clip">
      <div className="flex items-center gap-3 border-b border-[var(--color-border)] px-4 py-3">
        <CheckToggle checked={allSelected} label="Tümünü seç" disabled={pending}
          onClick={() => setSelected(allSelected ? new Set() : new Set(selectable.map((l) => l.id)))} />
        <p className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--color-text-primary)]">{name}</p>
        <span className="text-xs text-[var(--color-text-muted)]">{lines.length} iş</span>
      </div>

      <ul className="divide-y divide-[var(--color-border)]">
        {lines.map((l) => (
          <PayableRow key={l.id} line={l} checked={selected.has(l.id)} disabled={pending}
            price={prices[l.id] ?? (l.cost === null ? '' : String(l.cost))}
            onToggle={() => toggle(l.id)} onPrice={(v) => setPrices((prev) => ({ ...prev, [l.id]: v }))} />
        ))}
      </ul>

      <div className="sticky bottom-0 border-t border-[var(--color-border)] bg-[var(--color-bg-tertiary)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="mr-auto">
            <p className="text-lg font-medium tabular-nums text-[var(--color-text-primary)]">{formatCurrency(total)}</p>
            <p className="text-xs text-[var(--color-text-muted)]">{chosen.length ? `${chosen.length} iş seçili` : 'İş seç'}</p>
          </div>
          {unpriced.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="warning">{unpriced.length} ücretsiz</Badge>
              <Input type="number" min="0" inputMode="decimal" value={bulkPrice} placeholder="₺" className="w-24 text-right"
                aria-label="Ücretsizlere yazılacak tutar" onChange={(e) => setBulkPrice(e.target.value)} />
              <Button type="button" variant="ghost" size="sm" disabled={!hasPrice(Number(bulkPrice))} onClick={fillUnpriced}>Hepsine yaz</Button>
              <Button type="button" variant="ghost" size="sm" disabled={pending}
                onClick={() => setSelected(new Set(chosen.filter((l) => hasPrice(costOf(l))).map((l) => l.id)))}>Seçimden çıkar</Button>
            </div>
          )}
          <div className="flex gap-2">
            <Button type="button" variant="secondary" disabled={pending || drafts === 0 || unpriced.length > 0} onClick={() => run(false)}>
              Yalnız onayla
            </Button>
            <Button type="button" disabled={pending || chosen.length === 0 || unpriced.length > 0} onClick={() => setConfirming(true)}>
              Onayla ve öde
            </Button>
          </div>
        </div>
      </div>

      {/* Düğmeler SABİT alt çubukta: gövdenin sonunda dururken telefonda
          onay düğmesini görmek için kaydırmak gerekiyordu. */}
      <Dialog
        open={confirming}
        onClose={() => !pending && setConfirming(false)}
        title={`${formatCurrency(total)} ödendi mi?`}
        className="sm:max-w-sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" disabled={pending} onClick={() => setConfirming(false)}>Vazgeç</Button>
            <Button type="button" data-autofocus disabled={pending} isLoading={pending} onClick={() => run(true)}>Ödendi işaretle</Button>
          </div>
        }
      >
        <p className="text-sm text-[var(--color-text-secondary)]">
          {name} için {chosen.length} iş ödendi işaretlenir, gider defterine yazılır ve kendisine bildirim gider.
          Panel para göndermez; havaleyi sen yaparsın.
        </p>
      </Dialog>
    </div>
  );
}
