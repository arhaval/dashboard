'use client';

/**
 * İşe bağlı olmayan ödeme: prim, elden kapama, eski borç.
 *
 * Ödenecekler sekmesi yalnız iş kalemlerinden ödeme yapar; iş kaydı olmayan
 * bir ödemeyi yazmanın yolu yoktu (deftere elle gider yazılıyor, kişinin
 * ödeme geçmişine girmiyordu). Buradan açılan kayıt ÖDENDİ olarak düşer ve
 * deftere de aynı tarihle yazılır.
 *
 * Alıcı ekipten olmak zorunda değil: "Ekipte değil" seçilince isim yazılır.
 * Tek bir ödeme için o kişiye panel hesabı (ve panele giriş) açmak gerekmesin.
 */

import * as React from 'react';
import { Plus } from 'lucide-react';
import { useActionTransition } from '@/hooks/use-action-transition';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { formatCurrency } from '@/lib/utils';
import { createDirectPayment } from './actions';

export interface PayableUser {
  id: string;
  name: string;
}

/** Açılır listede "ekipte değil" seçeneğinin değeri. */
const DISARIDAN = '__disaridan__';

function PaymentForm({ users, today, formId, onDone, onPending }: {
  users: PayableUser[]; today: string; formId: string;
  onDone: () => void; onPending: (p: boolean) => void;
}) {
  const router = useRouter();
  const id = React.useId();
  const [pending, start] = useActionTransition();
  const [error, setError] = React.useState<string | null>(null);
  const [amount, setAmount] = React.useState('');
  const [kime, setKime] = React.useState('');
  const disaridan = kime === DISARIDAN;
  // Kaydet düğmesi sabit alt çubukta, formun DIŞINDA: durumu dışarı bildir.
  React.useEffect(() => { onPending(pending); }, [pending, onPending]);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const text = (k: string) => String(fd.get(k) ?? '').trim();
    setError(null);
    start(async () => {
      const res = await createDirectPayment({
        userId: disaridan ? undefined : text('userId'),
        payeeName: disaridan ? text('payeeName') : undefined,
        amount: Number(text('amount')),
        paymentDate: text('paymentDate'),
        notes: text('notes') || undefined,
      });
      if (!res.success) { setError(res.error ?? 'Kaydedilemedi'); return; }
      router.refresh();
      onDone();
    });
  };

  const tutar = Number(amount);

  return (
    <form id={formId} onSubmit={submit} className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-u`} required>Kime</Label>
        <Select id={`${id}-u`} name="userId" required value={kime} onChange={(e) => setKime(e.target.value)}>
          <option value="" disabled>Kişi seç</option>
          {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          <option value={DISARIDAN}>Ekipte değil — isim yazayım</option>
        </Select>
      </div>
      {disaridan && (
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-p`} required>İsim</Label>
          <Input id={`${id}-p`} name="payeeName" required minLength={2} maxLength={120} placeholder="Örn. Serbest kurgucu — Ahmet" autoFocus />
          <p className="text-xs text-[var(--color-text-tertiary)]">
            Panelde hesap açılmaz. Ödeme deftere düşer, kişi listelerinde görünmez.
          </p>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-a`} required>Tutar (₺)</Label>
          <Input
            id={`${id}-a`} name="amount" type="number" min="0.01" step="0.01" max="1000000" required
            placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-d`} required>Ödeme tarihi</Label>
          <Input id={`${id}-d`} name="paymentDate" type="date" required max={today} defaultValue={today} />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-n`}>Ne için</Label>
        <Textarea id={`${id}-n`} name="notes" rows={2} maxLength={300} placeholder="Örn. Haziran kapanışı, prim" />
        <p className="text-xs text-[var(--color-text-tertiary)]">Deftere bu yazı düşer; boş bırakırsan kişinin adı yazılır.</p>
      </div>
      {error && (
        <p role="alert" className="rounded-[var(--radius-md)] bg-[var(--color-error-muted)] px-3 py-2 text-xs text-[var(--color-error)]">{error}</p>
      )}
      <p className="text-sm text-[var(--color-text-secondary)]">
        {tutar > 0 ? `${formatCurrency(tutar)} gider yazılacak` : 'Gider olarak deftere düşer'}
      </p>
    </form>
  );
}

export function DirectPaymentButton({ users, today }: { users: PayableUser[]; today: string }) {
  const [open, setOpen] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const formId = React.useId();
  // Ekip boş olsa da düğme durur: ekip dışı birine ödeme yazılabiliyor.
  return (
    <>
      <Button type="button" onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" /> Ödeme ekle
      </Button>
      {open && (
        <Dialog
          open
          onClose={() => !pending && setOpen(false)}
          title="Ödeme ekle"
          description="İşe bağlı olmayan ödeme — prim, elden kapama, eski borç. Yapılmış olarak kaydedilir."
          // Kaydet düğmesi SABİT alt çubukta: formun sonunda dururken telefonda
          // düğmeyi görmek için kaydırmak gerekiyordu.
          footer={
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" disabled={pending} onClick={() => setOpen(false)}>Vazgeç</Button>
              <Button type="submit" form={formId} disabled={pending}>{pending ? 'Kaydediliyor…' : 'Ödemeyi kaydet'}</Button>
            </div>
          }
        >
          <PaymentForm
            users={users} today={today} formId={formId}
            onDone={() => setOpen(false)} onPending={setPending}
          />
        </Dialog>
      )}
    </>
  );
}
