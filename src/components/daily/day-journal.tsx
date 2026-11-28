'use client';

/**
 * Günün notu — üç soru. Ana ekranda bugün için, Günlük sayfasında herhangi
 * bir gün için aynı bileşen.
 *
 * Kaydet düğmesi yok: yazmayı bırakınca kendi kaydeder (Ctrl+Enter hemen).
 * Not almak bir iş gibi hissettirmemeli. Kutular yazdıkça uzar.
 * "Panelin gördüklerini ekle" bugünün kayıtlarını madde madde yazar.
 * "Yarın" kutusunda her satır bir madde: ertesi sabah ana ekranda plan olur.
 */

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import { JOURNAL_LIMITS, planFromText, planToText, type PlanItem } from '@/lib/day-journal';
import { saveDayJournalAction } from '@/app/(dashboard)/gunluk/actions';

export interface JournalValue {
  note: string | null;
  learned: string | null;
  plan: PlanItem[];
}

/** Yazmayı bıraktıktan kaç ms sonra kaydedilir. */
const AUTOSAVE_MS = 1200;

type SaveState = 'IDLE' | 'PENDING' | 'SAVING' | 'SAVED' | 'ERROR';

const AREA =
  'block w-full resize-none bg-transparent text-[15px] leading-7 text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] outline-none [field-sizing:content]';

function Question({
  n,
  id,
  label,
  aside,
  children,
}: {
  n: string;
  id: string;
  label: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="group relative grid grid-cols-[28px_minmax(0,1fr)] gap-x-3 py-4 sm:grid-cols-[36px_minmax(0,1fr)]">
      <span className="pt-0.5 font-mono text-xs tabular-nums text-[var(--color-text-muted)] group-focus-within:text-[var(--color-accent-light)]">
        {n}
      </span>
      <div className="min-w-0">
        <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <label htmlFor={id} className="text-sm font-semibold tracking-tight text-[var(--color-text-primary)]">{label}</label>
          {aside}
        </div>
        {children}
      </div>
    </div>
  );
}

export function DayJournal({
  day,
  isToday,
  initial,
  draft,
}: {
  day: string;
  isToday: boolean;
  initial: JournalValue;
  /** Panelin o gün gördüğü kayıtlar, madde madde (yalnızca bugün için). */
  draft?: string;
}) {
  const router = useRouter();
  const start = { note: initial.note ?? '', learned: initial.learned ?? '', plan: planToText(initial.plan) };
  const [values, setValues] = React.useState(start);
  const { note, learned, plan } = values;
  const [state, setState] = React.useState<SaveState>('IDLE');
  const [savedAt, setSavedAt] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  // Son yazılan + son kaydedilen hal; işaretler (bitti/vazgeçildi) korunsun diye önceki plan.
  const latest = React.useRef(start);
  const lastSaved = React.useRef(start);
  const prevPlan = React.useRef(initial.plan);
  const timer = React.useRef<number | null>(null);

  const flush = React.useCallback(async () => {
    if (timer.current) window.clearTimeout(timer.current);
    const v = latest.current;
    const s = lastSaved.current;
    if (v.note === s.note && v.learned === s.learned && v.plan === s.plan) return;
    setState('SAVING');
    const items = planFromText(v.plan, prevPlan.current);
    const res = await saveDayJournalAction({ day, note: v.note, learned: v.learned, plan: items });
    if (!res.success) {
      setState('ERROR');
      setError(res.error ?? 'Kaydedilemedi');
      return;
    }
    lastSaved.current = v;
    prevPlan.current = items;
    setError(null);
    setState('SAVED');
    setSavedAt(new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }));
    router.refresh();
  }, [day, router]);

  const edit = (field: keyof typeof start) => (value: string) => {
    latest.current = { ...latest.current, [field]: value };
    setValues(latest.current);
    setState('PENDING');
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, AUTOSAVE_MS);
  };

  // Sayfadan ayrılırken bekleyen yazı kaybolmasın.
  React.useEffect(() => () => {
    if (timer.current) {
      window.clearTimeout(timer.current);
      void flush();
    }
  }, [flush]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      void flush();
    }
  };

  const status =
    state === 'PENDING' ? 'Yazılıyor…'
    : state === 'SAVING' ? 'Kaydediliyor…'
    : state === 'SAVED' ? `Kaydedildi · ${savedAt}`
    : state === 'ERROR' ? error
    : initial.note || initial.learned || initial.plan.length ? 'Kayıtlı' : 'Yazdıkça kaydedilir';

  const planCount = planFromText(plan).length;
  const id = `j-${day}`;

  return (
    <div onKeyDown={onKeyDown}>
      <div className="divide-y divide-[var(--color-border)]">
        <Question
          n="01"
          id={`${id}-did`}
          label={isToday ? 'Bugün ne yaptık?' : 'Ne yaptık?'}
          aside={draft ? (
            <button type="button" onClick={() => edit('note')(note.trim() ? `${note.trimEnd()}\n${draft}` : draft)}
              className="text-xs font-medium text-[var(--color-accent-light)] hover:text-[var(--color-text-primary)]">
              Panelin gördüklerini ekle
            </button>
          ) : null}
        >
          <textarea id={`${id}-did`} value={note} onChange={(e) => edit('note')(e.target.value)}
            maxLength={JOURNAL_LIMITS.note} rows={2} className={cn(AREA, 'min-h-14')}
            placeholder="Toplantılar, kararlar, konuşulanlar, yapılan işler…" />
        </Question>

        <Question n="02" id={`${id}-learned`} label="Ne öğrendik, ne ters gitti?">
          <textarea id={`${id}-learned`} value={learned} onChange={(e) => edit('learned')(e.target.value)}
            maxLength={JOURNAL_LIMITS.learned} rows={1} className={cn(AREA, 'min-h-7')}
            placeholder="Tutan, tutmayan, bir dahakine farklı yapacağımız şey…" />
        </Question>

        <Question
          n="03"
          id={`${id}-plan`}
          label={isToday ? 'Yarın ne yapacağız?' : 'Ertesi gün ne yapacağız?'}
          aside={<span className="font-mono text-[11px] tabular-nums text-[var(--color-text-muted)]">{planCount}/{JOURNAL_LIMITS.planItems}</span>}
        >
          <textarea id={`${id}-plan`} value={plan} onChange={(e) => edit('plan')(e.target.value)}
            rows={3} className={cn(AREA, 'min-h-[84px]')}
            placeholder={'Her satır bir madde — sabah ana ekranda plan olur\nSangal ile toplantı\nMaç günü postunu paylaş'} />
        </Question>
      </div>

      <p className={cn('pt-3 text-right text-xs',
        state === 'ERROR' ? 'text-[var(--color-error)]' : 'text-[var(--color-text-muted)]')} aria-live="polite">
        {status}
        {state !== 'ERROR' && <span className="ml-2 hidden text-[var(--color-border-hover)] sm:inline">Ctrl + Enter</span>}
      </p>
    </div>
  );
}
