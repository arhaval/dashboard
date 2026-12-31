'use client';

/**
 * Beklenen gelir / planlanan gider ekleme penceresi. Kayıt deftere yazılmaz;
 * Borç / Alacak kartında bekler, "Tahsil edildi" ya da "Ödendi" denince işlenir.
 */

import * as React from 'react';
import { useActionTransition } from '@/hooks/use-action-transition';
import { useRouter } from 'next/navigation';
import { Plus } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { createPlannedEntryAction } from './actions';

type Kind = 'income' | 'expense';

const TEXT: Record<Kind, { open: string; title: string; hint: string; date: string; titlePlaceholder: string; categories: { value: string; label: string }[] }> = {
  income: {
    open: 'Alacak ekle', title: 'Beklenen gelir', hint: 'Anlaşılmış ama henüz gelmemiş para', date: 'Beklenen tarih',
    titlePlaceholder: 'Örn. Reklam anlaşması',
    categories: [
      { value: 'SPONSORLUK', label: 'Sponsorluk' }, { value: 'REKLAM', label: 'Reklam' },
      { value: 'TURNUVA', label: 'Turnuva' }, { value: 'DIGER', label: 'Diğer' },
    ],
  },
  expense: {
    open: 'Gider planla', title: 'Planlanan gider', hint: 'Yaklaşan ama henüz ödenmemiş gider', date: 'Son ödeme tarihi',
    titlePlaceholder: 'Örn. Sunucu faturası',
    categories: ['Ekipman', 'Sunucu / Altyapı', 'Pazarlama', 'Ödül / Ödeme', 'Etkinlik', 'Lisans / Yazılım', 'Diğer']
      .map((c) => ({ value: c, label: c })),
  },
};

function EntryForm({ kind, formId, onDone, onPending }: {
  kind: Kind; formId: string; onDone: () => void; onPending: (p: boolean) => void;
}) {
  const router = useRouter();
  const id = React.useId();
  const [pending, start] = useActionTransition();
  const [error, setError] = React.useState<string | null>(null);
  const t = TEXT[kind];
  // Kaydet düğmesi sabit alt çubukta, formun DIŞINDA: durumu dışarı bildir.
  React.useEffect(() => { onPending(pending); }, [pending, onPending]);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const text = (k: string) => String(fd.get(k) ?? '');
    setError(null);
    start(async () => {
      const res = await createPlannedEntryAction({
        kind, title: text('title'), amount: Number(text('amount')), category: text('category'), date: text('date'), notes: text('notes'),
      });
      if (!res.success) { setError(res.error ?? 'Kaydedilemedi'); return; }
      router.refresh();
      onDone();
    });
  };

  return (
    <form id={formId} onSubmit={submit} className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-t`} required>Başlık</Label>
        <Input id={`${id}-t`} name="title" required maxLength={200} placeholder={t.titlePlaceholder} autoFocus />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-a`} required>Tutar (₺)</Label>
          <Input id={`${id}-a`} name="amount" type="number" min="0.01" step="0.01" required placeholder="0" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-d`} required>{t.date}</Label>
          <Input id={`${id}-d`} name="date" type="date" required />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-c`} required>Kategori</Label>
        <Select id={`${id}-c`} name="category" required>
          {t.categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-n`}>Not</Label>
        <Textarea id={`${id}-n`} name="notes" rows={2} maxLength={1000} placeholder="İsteğe bağlı" />
      </div>
      {error && <p role="alert" className="rounded-[var(--radius-md)] bg-[var(--color-error-muted)] px-3 py-2 text-xs text-[var(--color-error)]">{error}</p>}
    </form>
  );
}

export function AddEntryButton({ kind }: { kind: Kind }) {
  const [open, setOpen] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const formId = React.useId();
  const t = TEXT[kind];
  return (
    <>
      <Button type="button" variant="secondary" size="xs" onClick={() => setOpen(true)}>
        <Plus className="h-3.5 w-3.5" /> {t.open}
      </Button>
      {open && (
        <Dialog
          open
          onClose={() => !pending && setOpen(false)}
          title={t.title}
          description={t.hint}
          // Kaydet düğmesi SABİT alt çubukta (telefonda kaydırmadan görünsün).
          footer={
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" disabled={pending} onClick={() => setOpen(false)}>Vazgeç</Button>
              <Button type="submit" form={formId} disabled={pending}>{pending ? 'Kaydediliyor…' : 'Kaydet'}</Button>
            </div>
          }
        >
          <EntryForm kind={kind} formId={formId} onDone={() => setOpen(false)} onPending={setPending} />
        </Dialog>
      )}
    </>
  );
}
