'use client';

/**
 * Seslendirme metni: otomatik kayıt, kelime sayısı, tahmini süre, kopyalama ve
 * önceki sürümler. Arada başka biri kaydettiyse yazmayı durdurur; kullanıcı
 * kendi metnini kopyalayıp güncel metni yükleyebilir.
 */

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { Check, Copy, History, Maximize2, Minimize2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useAutosave } from '@/hooks/use-autosave';
import { cn } from '@/lib/utils';
import { WORDS_PER_MINUTE, countWords, speechDuration } from '@/lib/content-board';
import { ForecastPanel } from './forecast-panel';
import { SaveState } from './save-state';
import { TextVersions } from './text-versions';
import { useBackClose } from '@/hooks/use-back-close';
import { applyMotorText, restoreTextVersion, saveContentText, type ContentDetail } from './queue-actions';
import type { Person } from './content-queue.constants';

const MotorWriteDialog = dynamic(() => import('./motor-write-dialog').then((m) => m.MotorWriteDialog), { ssr: false });

interface ScriptEditorProps {
  detail: ContentDetail;
  people: Person[];
  readOnly: boolean;
  /** Sunucudaki güncel kartı yeniden yükler (sürüme dönüş / çakışma sonrası). */
  onReload: () => void;
  /** Metin kaydedildi; taşıma kuralları güncel metne baksın. */
  onSaved: (text: string) => void;
}

export function ScriptEditor({ detail, people, readOnly, onReload, onSaved }: ScriptEditorProps) {
  const { card, versions } = detail;
  const version = useRef(card.text_version);
  const [conflict, setConflict] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  const [copied, setCopied] = useState(false);
  const [full, setFull] = useState(false);
  const [motor, setMotor] = useState(false);

  useBackClose(full, () => setFull(false));
  // Tam ekranda Esc yalnız tam ekranı kapatır; kart penceresine ulaşmaz.
  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setFull(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [full]);

  const save = async (text: string) => {
    const res = await saveContentText({ id: card.id, text, baseVersion: version.current });
    if (res.version !== undefined) { version.current = res.version; onSaved(text); }
    if (res.conflict) setConflict(true);
    return { error: res.error, stop: res.conflict };
  };
  const text = useAutosave({ initial: card.content_text ?? '', save });
  const words = countWords(text.value);

  async function copy() {
    await navigator.clipboard.writeText(text.value).then(() => setCopied(true), () => setCopied(false));
    window.setTimeout(() => setCopied(false), 1500);
  }

  async function restore(versionId: string) {
    await text.flush();
    const res = await restoreTextVersion(card.id, versionId);
    if (!res.error) onReload();
    return res.error ?? null;
  }

  /** Motor'un metni karttakinin yerine geçer; eskisi sürüm olarak kalır. */
  async function applyMotor(next: string): Promise<string | null> {
    await text.flush();
    const res = await applyMotorText(card.id, next, version.current);
    if (res.error !== undefined) return res.error;
    onReload();
    return null;
  }

  return (
    <div className={cn(full
      ? 'fixed inset-0 z-50 flex flex-col gap-3 overflow-y-auto bg-[var(--color-bg-primary)] px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-[max(12px,env(safe-area-inset-top))] sm:px-8'
      : 'space-y-2.5')}>
      {full && <p className="truncate text-sm font-semibold text-[var(--color-text-primary)]">{card.title}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[var(--color-text-secondary)]" title={`Dakikada ${WORDS_PER_MINUTE} kelime hızıyla`}>
          <span className="tabular-nums">{words}</span> kelime
          {words > 0 && <> · yaklaşık <span className="tabular-nums">{speechDuration(words)}</span></>}
        </p>
        <div className="flex items-center gap-1">
          {detail.motor && !readOnly && !conflict && (
            <Button variant="ghost" size="sm" onClick={() => setMotor(true)} title="Taslaktan, kanalın tutan metinlerine bakarak yazar">
              <Sparkles className="h-3.5 w-3.5" /> Motor&apos;la yaz
            </Button>
          )}
          {!readOnly && !conflict && <SaveState status={text.status} error={text.error} onRetry={() => void text.flush()} />}
          <Button variant="ghost" size="sm" onClick={copy} disabled={!text.value}>
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}{copied ? 'Kopyalandı' : 'Kopyala'}
          </Button>
          <Button variant="ghost" size="sm" aria-expanded={showVersions} disabled={versions.length === 0} onClick={() => setShowVersions((v) => !v)}>
            <History className="h-3.5 w-3.5" /> Sürümler{versions.length > 0 ? ` (${versions.length})` : ''}
          </Button>
          <Button variant="ghost" size="sm" aria-pressed={full} onClick={() => setFull((v) => !v)} title={full ? 'Karta dön (Esc)' : 'Metni tam ekranda aç'}>
            {full ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}{full ? 'Küçült' : 'Tam ekran'}
          </Button>
        </div>
      </div>

      {conflict && (
        <div role="alert" className="space-y-2 rounded-[var(--radius-md)] border border-transparent bg-[var(--color-warning-muted)] p-3 text-xs text-[var(--color-text-primary)]">
          <p>Bu metni sen yazarken başka biri değiştirdi. Onun yazdığını ezmemek için kayıt durdu.</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={copy}>{copied ? 'Kopyalandı' : 'Benim metnimi kopyala'}</Button>
            <Button size="sm" onClick={onReload}>Güncel metni yükle</Button>
          </div>
        </div>
      )}

      {motor && <MotorWriteDialog cardId={card.id} title={card.title} onClose={() => setMotor(false)} onApply={applyMotor} />}

      {detail.forecastModel && <ForecastPanel title={card.title} text={text.value} model={detail.forecastModel} />}

      {showVersions && <TextVersions versions={versions} people={people} readOnly={readOnly || conflict} onRestore={restore} />}

      <Textarea value={text.value} readOnly={readOnly || conflict} onChange={(e) => text.change(e.target.value)} onBlur={() => void text.flush()}
        aria-label="Seslendirme metni" placeholder={readOnly ? 'Bu kartta metin yok.' : 'Seslendirilecek metni buraya yaz…'}
        className={full ? 'mx-auto min-h-[50dvh] w-full max-w-4xl flex-1 resize-none px-4 py-4 text-lg leading-9 sm:px-8 sm:py-6' : 'min-h-[46dvh] text-[15px] leading-7'} />
    </div>
  );
}
