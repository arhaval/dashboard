'use client';

/**
 * Kartta "Motor'la yaz": taslak ve bilgiler kartan dolu gelir, format kartın
 * türünden, süre formatından seçilir. Motor yazınca sonuç gösterilir;
 * "Metne koy" karttaki metnin yerine geçer (eskisi sürümlerde kalır).
 */

import { useEffect, useState } from 'react';
import { useActionTransition } from '@/hooks/use-action-transition';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { countWords } from '@/lib/content-board';
import { DURATION_OPTIONS, WORD_TARGETS, type DurationOption } from '@/app/(dashboard)/motor/engine.constants';
import { motorSetup, writeWithMotor, type MotorDraft, type MotorSetup } from './motor-actions';

interface MotorWriteDialogProps {
  cardId: string;
  title: string;
  onClose: () => void;
  /** Motor'un metnini karta koyar; hata varsa metni döner. */
  onApply: (text: string) => Promise<string | null>;
}

export function MotorWriteDialog({ cardId, title, onClose, onApply }: MotorWriteDialogProps) {
  const [setup, setSetup] = useState<MotorSetup | null>(null);
  const [formatId, setFormatId] = useState('');
  const [duration, setDuration] = useState<DurationOption>('60 sn');
  const [draft, setDraft] = useState('');
  const [facts, setFacts] = useState('');
  const [result, setResult] = useState<MotorDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useActionTransition();

  useEffect(() => {
    let live = true;
    void motorSetup(cardId).then((res) => {
      if (!live) return;
      if (res.error !== undefined) { setError(res.error); return; }
      setSetup(res);
      setFormatId(res.formatId);
      setDuration(res.duration);
      setDraft(res.draft);
      setFacts(res.facts);
    });
    return () => { live = false; };
  }, [cardId]);

  function write(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const res = await writeWithMotor({ cardId, formatId, duration, draft, facts });
      if (res.error !== undefined) setError(res.error);
      else setResult(res);
    });
  }

  function apply() {
    if (!result) return;
    start(async () => {
      const failed = await onApply(result.text);
      if (failed) setError(failed);
      else onClose();
    });
  }

  const target = WORD_TARGETS[duration];
  return (
    <Dialog open onClose={onClose} title="Motor'la yaz" description={title} className="sm:max-w-2xl">
      {!setup && !error && <p className="text-sm text-[var(--color-text-secondary)]">Hazırlanıyor…</p>}

      {setup && !result && (
        <form onSubmit={write} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="motor-format" className="mb-1.5 block text-xs">Format</Label>
              <Select id="motor-format" value={formatId} onChange={(e) => setFormatId(e.target.value)}>
                {setup.formats.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="motor-sure" className="mb-1.5 block text-xs">Süre (yaklaşık {target.min}–{target.max} kelime)</Label>
              <Select id="motor-sure" value={duration} onChange={(e) => setDuration(e.target.value as DurationOption)}>
                {DURATION_OPTIONS.map((d) => <option key={d} value={d}>{d}</option>)}
              </Select>
            </div>
          </div>
          <div>
            <Label htmlFor="motor-taslak" className="mb-1.5 block text-xs">Taslak: ne anlatılacak (kendi notların, ham metin)</Label>
            <Textarea id="motor-taslak" rows={8} value={draft} onChange={(e) => setDraft(e.target.value)}
              placeholder="Olay, kişiler, sayılar, söylemek istediğin. Motor yalnız burada yazanı kullanır." />
          </div>
          <div>
            <Label htmlFor="motor-bilgi" className="mb-1.5 block text-xs">Ek bilgiler ve kaynaklar (isteğe bağlı)</Label>
            <Textarea id="motor-bilgi" rows={4} value={facts} onChange={(e) => setFacts(e.target.value)} />
          </div>
          {error && <p role="alert" className="text-sm text-[var(--color-error)]">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>Vazgeç</Button>
            <Button type="submit" data-autofocus disabled={pending || (!draft.trim() && !facts.trim())}>
              {pending ? 'Motor yazıyor… (yarım dakika sürebilir)' : 'Yaz'}
            </Button>
          </div>
        </form>
      )}

      {result && (
        <div className="space-y-4">
          <p className="text-xs text-[var(--color-text-secondary)]"><span className="tabular-nums">{countWords(result.text)}</span> kelime</p>
          <Textarea readOnly rows={14} value={result.text} aria-label="Motor'un yazdığı metin" className="text-[15px] leading-7" />
          {result.notes.length > 0 && (
            <div className="rounded-[var(--radius-md)] bg-[var(--color-info-muted)] p-3 text-xs text-[var(--color-text-primary)]">
              <p className="mb-1 font-semibold">Motor&apos;un notları (metne konmadı)</p>
              <ul className="list-disc space-y-0.5 pl-4">{result.notes.map((n) => <li key={n}>{n}</li>)}</ul>
            </div>
          )}
          {error && <p role="alert" className="text-sm text-[var(--color-error)]">{error}</p>}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link href={`/motor/${result.scriptId}`} className="text-xs text-[var(--color-text-secondary)] hover:underline">Motor&apos;da aç (seçenekli girişler)</Link>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setResult(null)} disabled={pending}>Yeniden yaz</Button>
              <Button data-autofocus onClick={apply} disabled={pending}>{pending ? 'Konuyor…' : 'Metne koy'}</Button>
            </div>
          </div>
        </div>
      )}

      {!setup && error && (
        <div className="space-y-3">
          <p role="alert" className="text-sm text-[var(--color-error)]">{error}</p>
          <div className="flex justify-end"><Button variant="ghost" onClick={onClose}>Kapat</Button></div>
        </div>
      )}
    </Dialog>
  );
}
