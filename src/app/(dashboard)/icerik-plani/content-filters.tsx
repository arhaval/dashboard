'use client';

/** Filtre satırı: arama + aşama, içerik türü, çekim türü, format, güncellik, öncelik. Telefonda seçimler katlanır. */

import { useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import {
  EMPTY_FILTERS, FORMAT_OPTIONS, KIND_OPTIONS, PRIORITY_OPTIONS, SHOOT_OPTIONS, STAGES, TIMELINESS_OPTIONS, UNSET,
  type ContentFilters, type Option,
} from '@/lib/content-board';

const GROUPS: { key: Exclude<keyof ContentFilters, 'ara'>; label: string; options: readonly Option[] }[] = [
  { key: 'asama', label: 'Tüm aşamalar', options: STAGES.map((s) => ({ value: s.key, label: s.label })) },
  { key: 'tur', label: 'Tüm içerik türleri', options: [...KIND_OPTIONS, { value: UNSET, label: 'Seçilmemiş' }] },
  { key: 'cekim', label: 'Tüm çekim türleri', options: [...SHOOT_OPTIONS, { value: UNSET, label: 'Seçilmemiş' }] },
  { key: 'format', label: 'Tüm formatlar', options: FORMAT_OPTIONS },
  { key: 'guncellik', label: 'Gündem + zamansız', options: TIMELINESS_OPTIONS },
  { key: 'oncelik', label: 'Tüm öncelikler', options: PRIORITY_OPTIONS },
];

export function ContentFilterBar({ value, onChange }: { value: ContentFilters; onChange: (next: ContentFilters) => void }) {
  const [open, setOpen] = useState(false);
  const active = GROUPS.filter((g) => value[g.key]).length;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-0 flex-1 sm:max-w-56 lg:min-w-48">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-text-muted)]" />
        <Input type="search" value={value.ara} onChange={(e) => onChange({ ...value, ara: e.target.value })}
          placeholder="Başlık ya da #no" aria-label="İçerik ara" className="h-9 pl-8 text-[13px]" />
      </div>
      <Button variant="outline" size="sm" className="lg:hidden" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <SlidersHorizontal className="mr-1.5 h-3.5 w-3.5" /> Filtre{active > 0 ? ` (${active})` : ''}
      </Button>
      <div className={cn('w-full grid-cols-2 gap-2 sm:grid-cols-3 lg:flex lg:w-auto lg:flex-wrap', open ? 'grid' : 'hidden')}>
        {GROUPS.map((g) => (
          <Select key={g.key} value={value[g.key]} aria-label={g.label}
            onChange={(e) => onChange({ ...value, [g.key]: e.target.value })}
            className={cn('h-9 py-0 text-[13px] lg:w-auto', value[g.key] && 'border-[var(--color-text-secondary)]')}>
            <option value="">{g.label}</option>
            {g.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        ))}
      </div>
      {(active > 0 || value.ara) && (
        <Button variant="ghost" size="sm" onClick={() => onChange(EMPTY_FILTERS)}>
          <X className="mr-1 h-3.5 w-3.5" /> Temizle
        </Button>
      )}
    </div>
  );
}
