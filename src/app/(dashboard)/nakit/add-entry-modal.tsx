'use client';

import { useRef, useState, useTransition } from 'react';
import { TrendingUp, TrendingDown, Loader2 } from 'lucide-react';
import { createIncomeAction, createExpenseAction } from './actions';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { SegmentedControl } from '@/components/ui/tabs';

type Tab = 'income' | 'expense';

const INCOME_CATS = [
  { value: 'SPONSORLUK', label: 'Sponsorluk' },
  { value: 'REKLAM',     label: 'Reklam'     },
  { value: 'TURNUVA',    label: 'Turnuva'     },
  { value: 'DIGER',      label: 'Diğer'       },
];

const EXPENSE_CATS = [
  'Ekipman', 'Sunucu / Altyapı', 'Pazarlama',
  'Ödül / Ödeme', 'Etkinlik', 'Lisans / Yazılım', 'Diğer',
];

// ── Alan wrapper ──────────────────────────────────────────────────────────────

function Field({ label, required, children }: {
  label: string; required?: boolean; children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-medium text-[var(--color-text-secondary)]"
      >
        {label} {required && <span className="text-[var(--color-error)]">*</span>}
      </label>
      {children}
    </div>
  );
}

// ── Modal ─────────────────────────────────────────────────────────────────────

export function AddEntryModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('income');
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  // Her açılışta temiz başla (efekt değil, render sırasında ayarlama — React önerisi).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) { setError(null); setDone(false); }
  }

  if (!open) return null;

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);

    start(async () => {
      try {
        if (tab === 'income') await createIncomeAction(fd);
        else                  await createExpenseAction(fd);
        setDone(true);
        formRef.current?.reset();
        setTimeout(onClose, 800);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Bir hata oluştu.');
      }
    });
  }

  return (
    <Dialog open onClose={onClose} title="Yeni Kayıt Ekle">
      <SegmentedControl
        className="mb-4"
        items={[
          { key: 'income', label: 'Beklenen Gelir', icon: TrendingUp, active: tab === 'income', onClick: () => { setTab('income'); setError(null); } },
          { key: 'expense', label: 'Beklenen Gider', icon: TrendingDown, active: tab === 'expense', onClick: () => { setTab('expense'); setError(null); } },
        ]}
      />
          <form ref={formRef} onSubmit={submit} className="space-y-4">

            <Field label="Başlık / Açıklama" required>
              <Input name="title" required
                placeholder={tab === 'income' ? 'ör. ABC Sponsorluk Ödemesi' : 'ör. Sunucu Faturası — Haziran'}
              />
            </Field>

            <Field label="Tutar (₺)" required>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-[var(--color-text-muted)]"
                  >₺</span>
                <Input name="amount" type="number" min="1" step="0.01" required
                  className="pl-7" placeholder="0" />
              </div>
            </Field>

            <Field label="Kategori" required>
              <Select name="category" required >
                {tab === 'income'
                  ? INCOME_CATS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)
                  : EXPENSE_CATS.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </Field>

            <Field label={tab === 'income' ? 'Tahmini Geliş Tarihi' : 'Son Ödeme Tarihi'} required>
              <Input name={tab === 'income' ? 'expected_date' : 'due_date'}
                type="date" required />
            </Field>

            <Field label="Notlar / Detay">
              <Textarea name="notes" rows={2}
                placeholder={tab === 'income'
                  ? 'Sözleşme no, iletişim kişisi, koşullar...'
                  : 'Fatura no, tedarikçi, açıklama...'}
              />
            </Field>

            {error && (
              <p className="text-xs rounded-[var(--radius-md)] px-3 py-2 text-[var(--color-error)] bg-[var(--color-error-muted)] border border-[var(--color-error-muted)]"
              >
                {error}
              </p>
            )}

            {done && (
              <p className="text-xs rounded-[var(--radius-md)] px-3 py-2 text-center font-semibold text-[var(--color-success)] bg-[var(--color-success-muted)] border border-[var(--color-success-muted)]"
              >
                Kaydedildi
              </p>
            )}

            <Button type="submit" disabled={pending || done}
              size="md" className="w-full"
            >
              {pending
                ? <><Loader2 size={15} className="animate-spin" /> Kaydediliyor…</>
                : done ? 'Kaydedildi'
                : tab === 'income' ? 'Gelir Kaydı Ekle' : 'Gider Kaydı Ekle'}
            </Button>
      </form>
    </Dialog>
  );
}
