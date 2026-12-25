'use client';

import { useState } from 'react';
import { useActionTransition } from '@/hooks/use-action-transition';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { createSponsor, updateSponsor } from './actions';
import type { Sponsor, SponsorStatus, PaymentType } from './sponsor.constants';
import { Textarea } from '@/components/ui/textarea';
import { Dialog } from '@/components/ui/dialog';

interface Props {
  open: boolean;
  onClose: () => void;
  sponsor?: Sponsor | null;
}

const STATUSES: { value: SponsorStatus; label: string }[] = [
  { value: 'ACTIVE', label: 'Aktif' },
  { value: 'NEGOTIATING', label: 'Görüşülüyor' },
  { value: 'ENDED', label: 'Bitti' },
];

export function SponsorFormModal({ open, onClose, sponsor }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useActionTransition();
  const [paymentType, setPaymentType] = useState<PaymentType>(sponsor?.payment_type ?? 'LUMP');

  if (!open) return null;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = sponsor ? await updateSponsor(sponsor.id, fd) : await createSponsor(fd);
      if (res.error) setError(res.error);
      else onClose();
    });
  }

  const labelCls = 'mb-1 block text-xs font-medium';

  return (
    <Dialog open onClose={() => !isPending && onClose()} title={sponsor ? 'Sponsoru Düzenle' : 'Yeni Sponsor'} className="sm:max-w-2xl">
        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label className={`${labelCls} text-[var(--color-text-muted)]`}>Sponsor Adı <span className="text-[var(--color-error)]">*</span></label>
              <Input name="name" defaultValue={sponsor?.name ?? ''} placeholder="örn. TitanSeat" required />
            </div>

            <div>
              <label className={`${labelCls} text-[var(--color-text-muted)]`}>Logo {sponsor?.logo_path ? '(yeni seçilirse değişir)' : ''}</label>
              <Input name="logo" type="file" accept="image/*" className="py-1.5 pl-1.5 text-xs" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={`${labelCls} text-[var(--color-text-muted)]`}>Durum</label>
                <Select name="status" defaultValue={sponsor?.status ?? 'ACTIVE'}>
                  {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </Select>
              </div>
              <div>
                <label className={`${labelCls} text-[var(--color-text-muted)]`}>Toplam Bedel (₺)</label>
                <Input name="deal_value" type="number" step="0.01" min="0" defaultValue={sponsor?.deal_value ?? ''} placeholder="0" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={`${labelCls} text-[var(--color-text-muted)]`}>Ödeme Tipi</label>
                <Select name="payment_type" value={paymentType} onChange={(e) => setPaymentType(e.target.value as PaymentType)}>
                  <option value="LUMP">Tek Seferlik</option>
                  <option value="MONTHLY">Aylık Ödeme</option>
                </Select>
              </div>
              {paymentType === 'MONTHLY' && (
                <div>
                  <label className={`${labelCls} text-[var(--color-text-muted)]`}>Aylık Tutar (₺)</label>
                  <Input name="monthly_amount" type="number" step="0.01" min="0" defaultValue={sponsor?.monthly_amount ?? ''} placeholder="0" />
                </div>
              )}
            </div>
            {paymentType === 'MONTHLY' && (
              <p className="-mt-2 text-xs text-[var(--color-text-muted)]">
                Kaydettikten sonra sponsor detayında, başlangıç–bitiş aralığına göre aylık ödeme planı oluşturabilirsiniz.
              </p>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={`${labelCls} text-[var(--color-text-muted)]`}>Başlangıç</label>
                <Input name="start_date" type="date" defaultValue={sponsor?.start_date ?? ''} />
              </div>
              <div>
                <label className={`${labelCls} text-[var(--color-text-muted)]`}>Bitiş</label>
                <Input name="end_date" type="date" defaultValue={sponsor?.end_date ?? ''} />
              </div>
            </div>

            <div>
              <label className={`${labelCls} text-[var(--color-text-muted)]`}>İletişim</label>
              <Input name="contact" defaultValue={sponsor?.contact ?? ''} placeholder="Yetkili / e-posta / telefon" />
            </div>

            <div>
              <label className={`${labelCls} text-[var(--color-text-muted)]`}>Şartlar / Anlaşma Detayları</label>
              <Textarea name="terms" defaultValue={sponsor?.terms ?? ''} rows={5}
                placeholder="Logo kullanımı, süre, yükümlülükler, ödeme koşulları…"
              />
            </div>

            <div>
              <label className={`${labelCls} text-[var(--color-text-muted)]`}>Notlar</label>
              <Input name="notes" defaultValue={sponsor?.notes ?? ''} placeholder="Ek notlar" />
            </div>

            {error && <p className="text-sm text-[var(--color-error)]">{error}</p>}
          </div>

          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose} disabled={isPending}>İptal</Button>
            <Button type="submit" disabled={isPending}>{isPending ? 'Kaydediliyor…' : sponsor ? 'Güncelle' : 'Ekle'}</Button>
          </div>
        </form>
    </Dialog>
  );
}
