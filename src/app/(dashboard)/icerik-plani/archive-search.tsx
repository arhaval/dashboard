/** Arşiv araması: sunucuda çalışan düz form (adres çubuğunda kalır). */

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { FORMAT_OPTIONS, KIND_OPTIONS, UNSET } from '@/lib/content-board';

export function ArchiveSearch({ search, kind, format }: { search: string; kind: string; format: string }) {
  return (
    <form action="/icerik-plani" className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="gorunum" value="arsiv" />
      <Input type="search" name="ara" defaultValue={search} placeholder="Başlık ya da #no" aria-label="Arşivde ara" className="h-9 min-w-0 flex-1 text-[13px] sm:max-w-64" />
      <Select name="tur" defaultValue={kind} aria-label="İçerik türü" className="h-9 w-auto py-0 text-[13px]">
        <option value="">Tüm içerik türleri</option>
        {KIND_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        <option value={UNSET}>Seçilmemiş</option>
      </Select>
      <Select name="format" defaultValue={format} aria-label="Format" className="h-9 w-auto py-0 text-[13px]">
        <option value="">Tüm formatlar</option>
        {FORMAT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </Select>
      <Button type="submit" variant="outline" size="sm">Ara</Button>
    </form>
  );
}
