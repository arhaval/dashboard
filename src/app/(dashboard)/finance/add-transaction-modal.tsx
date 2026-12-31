'use client';

/**
 * Gerçekleşen gelir / gider: deftere doğrudan yazılan kayıt.
 *
 * Borç/Alacak kartındaki "Alacak ekle" ve "Gider planla" GELECEĞİ yazar;
 * burası olup bitmiş parayı. İkisi karışmasın diye pencere başlıkları ayrı.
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
import { CATEGORIES_BY_TYPE } from '@/constants';
import type { TransactionType } from '@/types';
import { createTransactionAction } from './actions';

export interface LedgerUser {
  id: string;
  name: string;
}

function LedgerForm({ users, today, formId, onDone, onPending }: {
  users: LedgerUser[]; today: string; formId: string;
  onDone: () => void; onPending: (p: boolean) => void;
}) {
  const router = useRouter();
  const id = React.useId();
  const [pending, start] = useActionTransition();
  const [error, setError] = React.useState<string | null>(null);
  // Kategori listesi türe bağlı; tür değişince seçim sıfırlanmalı.
  const [type, setType] = React.useState<TransactionType>('EXPENSE');
  const [category, setCategory] = React.useState('');
  // Kaydet düğmesi sabit alt çubukta, formun DIŞINDA: durumu dışarı bildir.
  React.useEffect(() => { onPending(pending); }, [pending, onPending]);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const text = (k: string) => String(fd.get(k) ?? '').trim();
    setError(null);
    start(async () => {
      const res = await createTransactionAction({
        type,
        category,
        amount: Number(text('amount')),
        date: text('date'),
        description: text('description') || undefined,
        userId: text('userId') || undefined,
      });
      if (!res.success) { setError(res.error ?? 'Kaydedilemedi'); return; }
      router.refresh();
      onDone();
    });
  };

  return (
    <form id={formId} onSubmit={submit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-t`} required>Tür</Label>
          <Select
            id={`${id}-t`} value={type}
            onChange={(e) => { setType(e.target.value as TransactionType); setCategory(''); }}
          >
            <option value="EXPENSE">Gider</option>
            <option value="INCOME">Gelir</option>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-c`} required>Kategori</Label>
          <Select id={`${id}-c`} value={category} onChange={(e) => setCategory(e.target.value)} required>
            <option value="" disabled>Kategori seç</option>
            {CATEGORIES_BY_TYPE[type].map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-a`} required>Tutar (₺)</Label>
          <Input id={`${id}-a`} name="amount" type="number" min="0.01" step="0.01" required placeholder="0" autoFocus />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-d`} required>Tarih</Label>
          <Input id={`${id}-d`} name="date" type="date" required max={today} defaultValue={today} />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-n`}>Açıklama</Label>
        <Textarea id={`${id}-n`} name="description" rows={2} maxLength={300} placeholder="İsteğe bağlı" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-u`}>İlgili kişi</Label>
        <Select id={`${id}-u`} name="userId" defaultValue="">
          <option value="">Yok</option>
          {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </Select>
        <p className="text-xs text-[var(--color-text-tertiary)]">
          Ekibe yapılan ödemeyi buradan değil, Ödemeler&apos;deki &quot;Ödeme ekle&quot; ile yaz: orada kişinin ödeme geçmişine de işler.
        </p>
      </div>
      {error && (
        <p role="alert" className="rounded-[var(--radius-md)] bg-[var(--color-error-muted)] px-3 py-2 text-xs text-[var(--color-error)]">{error}</p>
      )}
    </form>
  );
}

export function AddTransactionButton({ users, today }: { users: LedgerUser[]; today: string }) {
  const [open, setOpen] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const formId = React.useId();
  return (
    <>
      <Button type="button" variant="secondary" size="xs" onClick={() => setOpen(true)}>
        <Plus className="h-3.5 w-3.5" /> Gelir / gider ekle
      </Button>
      {open && (
        <Dialog
          open
          onClose={() => !pending && setOpen(false)}
          title="Gerçekleşen kayıt"
          description="Olmuş bir gelir ya da gider. Deftere bu ayın hareketlerine düşer."
          // Kaydet düğmesi SABİT alt çubukta: telefonda formun sonuna kadar
          // kaydırmadan görünsün.
          footer={
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" disabled={pending} onClick={() => setOpen(false)}>Vazgeç</Button>
              <Button type="submit" form={formId} disabled={pending}>{pending ? 'Kaydediliyor…' : 'Kaydet'}</Button>
            </div>
          }
        >
          <LedgerForm
            users={users} today={today} formId={formId}
            onDone={() => setOpen(false)} onPending={setPending}
          />
        </Dialog>
      )}
    </>
  );
}
