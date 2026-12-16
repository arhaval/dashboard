'use client';

/** Etiketli, otomatik kaydeden metin alanı (tek ya da çok satır). */

import { useId } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useAutosave } from '@/hooks/use-autosave';
import { SaveState } from './save-state';

interface AutoFieldProps {
  label: string;
  value: string | null;
  save: (value: string) => Promise<{ error?: string }>;
  readOnly?: boolean;
  rows?: number;
  placeholder?: string;
  hint?: string;
}

export function AutoField({ label, value, save, readOnly, rows, placeholder, hint }: AutoFieldProps) {
  const id = useId();
  const field = useAutosave({ initial: value ?? '', save });
  const props = {
    id, readOnly, placeholder,
    value: field.value,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => field.change(e.target.value),
    onBlur: () => void field.flush(),
  };
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <Label htmlFor={id}>{label}</Label>
        {!readOnly && field.status !== 'IDLE' && <SaveState status={field.status} error={field.error} onRetry={() => void field.flush()} />}
      </div>
      {rows ? <Textarea {...props} rows={rows} /> : <Input {...props} />}
      {hint && <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">{hint}</p>}
    </div>
  );
}
