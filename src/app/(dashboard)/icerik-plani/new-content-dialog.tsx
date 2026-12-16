'use client';

/** Yeni içerik: yalnız başlık zorunlu, diğer alanlar isteğe bağlı. Kart Fikirler'e düşer. */

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { suggestedVoiceStatus } from '@/lib/content-board';
import { ContentFieldsForm, EMPTY_FIELDS, type FieldValues } from './content-fields';
import { createContent } from './queue-actions';
import type { Person } from './content-queue.constants';

interface NewContentDialogProps { people: Person[]; onClose: () => void; onCreated: (id: string) => void }

export function NewContentDialog({ people, onClose, onCreated }: NewContentDialogProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [fields, setFields] = useState<FieldValues>(EMPTY_FIELDS);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function change(patch: Partial<FieldValues>) {
    setFields((prev) => {
      const next = { ...prev, ...patch };
      return patch.shoot_type === undefined ? next : { ...next, voice_status: suggestedVoiceStatus(patch.shoot_type, next) };
    });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const res = await createContent({ ...fields, title, description: description.trim() || null });
      if (res.error !== undefined) setError(res.error);
      else onCreated(res.id);
    });
  }

  return (
    <Dialog open onClose={onClose} title="Yeni içerik" description="Başlık yeterli; kalanını sonra doldurabilirsin.">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <Label htmlFor="yeni-baslik" required className="mb-1.5 block">Başlık</Label>
          <Input id="yeni-baslik" data-autofocus required maxLength={300} value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="yeni-aciklama" className="mb-1.5 block">Video fikri</Label>
          <Textarea id="yeni-aciklama" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <ContentFieldsForm value={fields} onChange={change} people={people} />
        {error && <p role="alert" className="text-sm text-[var(--color-error)]">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>Vazgeç</Button>
          <Button type="submit" disabled={pending || !title.trim()}>{pending ? 'Ekleniyor…' : 'İçeriği ekle'}</Button>
        </div>
      </form>
    </Dialog>
  );
}
