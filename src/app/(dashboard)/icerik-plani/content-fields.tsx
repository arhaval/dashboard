'use client';

/** Kartın seçimli alanları. Yeni içerik penceresi ve kart detayı aynı formu kullanır; başlık dışında hiçbiri zorunlu değil. */

import { useId } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import {
  CATEGORY_SUGGESTIONS, FORMAT_OPTIONS, PRIORITY_OPTIONS, SHOOT_OPTIONS, TIMELINESS_OPTIONS, VOICE_OPTIONS, type Option,
} from '@/lib/content-board';
import type { ContentFields as Fields, Person } from './content-queue.constants';

type Keys = 'content_type' | 'category' | 'shoot_type' | 'timeliness' | 'priority' | 'shoot_date' | 'planned_date' | 'owner_id' | 'voiced_by' | 'edited_by' | 'voice_status';
export type FieldValues = Pick<Fields, Keys>;

export const EMPTY_FIELDS: FieldValues = {
  content_type: null, category: null, shoot_type: null, timeliness: null, priority: 'NORMAL', shoot_date: null,
  planned_date: null, owner_id: null, voiced_by: null, edited_by: null, voice_status: 'BEKLENIYOR',
};

function Field({ label, children }: { label: string; children: (id: string) => React.ReactNode }) {
  const id = useId();
  return <div className="min-w-0"><Label htmlFor={id} className="mb-1.5 block text-xs">{label}</Label>{children(id)}</div>;
}

/** İlgili roldekiler üstte; diğerleri de seçilebilir (işi kim yaptıysa o). */
const ordered = (people: Person[], roles: string[]) =>
  [...people].sort((a, b) => Number(roles.includes(b.role)) - Number(roles.includes(a.role)) || a.name.localeCompare(b.name, 'tr'));

interface ContentFieldsProps {
  value: FieldValues;
  onChange: (patch: Partial<FieldValues>) => void;
  people: Person[];
  disabled?: boolean;
}

export function ContentFieldsForm({ value, onChange, people, disabled }: ContentFieldsProps) {
  const categories = useId();
  const choice = (key: Keys, label: string, options: readonly Option[], empty: string | null = 'Seçilmedi') => (
    <Field label={label}>{(id) => (
      <Select id={id} disabled={disabled} className="h-9 py-0 text-[13px]" value={value[key] ?? ''}
        onChange={(e) => onChange({ [key]: e.target.value || null })}>
        {empty !== null && <option value="">{empty}</option>}
        {/* Eski kayıtların listede olmayan değeri ("Gönderi / Post") kaybolmasın */}
        {value[key] && !options.some((o) => o.value === value[key]) && <option value={value[key] as string}>{value[key]}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </Select>
    )}</Field>
  );
  const person = (key: 'owner_id' | 'voiced_by' | 'edited_by', label: string, roles: string[]) =>
    choice(key, label, ordered(people, roles).map((p) => ({ value: p.id, label: p.name })));
  const date = (key: 'shoot_date' | 'planned_date', label: string) => (
    <Field label={label}>{(id) => (
      <Input id={id} type="date" disabled={disabled} className="h-9 text-[13px]" value={value[key] ?? ''} onChange={(e) => onChange({ [key]: e.target.value || null })} />
    )}</Field>
  );

  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-3.5">
      {choice('content_type', 'Format', FORMAT_OPTIONS)}
      {choice('shoot_type', 'Çekim türü', SHOOT_OPTIONS)}
      {choice('timeliness', 'Güncellik', TIMELINESS_OPTIONS)}
      {choice('priority', 'Öncelik', PRIORITY_OPTIONS, null)}
      <Field label="Kategori">{(id) => (
        <>
          <Input key={value.category ?? ''} id={id} list={categories} disabled={disabled} maxLength={60} className="h-9 text-[13px]" placeholder="Seç ya da yaz"
            defaultValue={value.category ?? ''}
            onBlur={(e) => { const v = e.target.value.trim() || null; if (v !== value.category) onChange({ category: v }); }} />
          <datalist id={categories}>{CATEGORY_SUGGESTIONS.map((c) => <option key={c} value={c} />)}</datalist>
        </>
      )}</Field>
      {person('owner_id', 'Sorumlu', ['ADMIN', 'PUBLISHER', 'YOUTUBER'])}
      {date('shoot_date', 'Çekim tarihi')}
      {date('planned_date', 'Planlanan yayın')}
      {choice('voice_status', 'Seslendirme', VOICE_OPTIONS, null)}
      {person('voiced_by', 'Seslendiren', ['VOICE', 'PUBLISHER'])}
      {person('edited_by', 'Kurgulayan', ['EDITOR'])}
    </div>
  );
}
