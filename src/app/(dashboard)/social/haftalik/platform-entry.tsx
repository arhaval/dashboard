'use client';

/**
 * Bir platformun haftalık elle girişi: tarayıcıdan okunan alanlar, analiz
 * sayfasına bağlantı, kaydet. Kick'te yayınlar tek tek girilir; toplamları
 * `streamTotals` hesaplar (süreyle ağırlıklı ortalama, deneme yayını hariç).
 */

import { useState } from 'react';
import { useActionTransition } from '@/hooks/use-action-transition';
import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Panel, PanelBody, PanelHeader } from '@/components/ui/panel';
import { WEEKLY_METRICS, type WeeklyPlatform, type WeeklyValues } from '@/lib/social-weekly';
import { saveWeeklyEntry } from './actions';
import { StreamRows } from './stream-rows';

const STREAM_KEYS = new Set(['stream_count', 'stream_minutes', 'avg_viewers', 'peak_viewers']);

interface PlatformEntryProps {
  platform: WeeklyPlatform;
  label: string;
  weekStart: string;
  url: string | null;
  saved: WeeklyValues;
  hint?: string;
}

export function PlatformEntry({ platform, label, weekStart, url, saved, hint }: PlatformEntryProps) {
  const streams = platform === 'KICK';
  const fields = WEEKLY_METRICS[platform].filter((m) => m.source === 'tarayici' && !(streams && STREAM_KEYS.has(m.key)));
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(fields.map((f) => [f.key, saved[f.key] != null ? String(saved[f.key]) : ''])),
  );
  const [streamValues, setStreamValues] = useState<WeeklyValues | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useActionTransition();

  const missing = WEEKLY_METRICS[platform].filter((m) => m.source === 'tarayici' && !m.optional && typeof saved[m.key] !== 'number').length;

  function save() {
    const typed = Object.fromEntries(
      Object.entries(values).filter(([, v]) => v.trim() !== '').map(([k, v]) => [k, Number(v.replace(/[.\s]/g, '').replace(',', '.'))]),
    );
    const all = { ...typed, ...(streamValues ?? {}) };
    if (Object.keys(all).length === 0) { setMessage({ ok: false, text: 'Girilmiş sayı yok' }); return; }
    startTransition(async () => {
      const res = await saveWeeklyEntry({ weekStart, platform, values: all });
      setMessage(res.error ? { ok: false, text: res.error } : { ok: true, text: `${res.written?.length ?? 0} alan kaydedildi` });
    });
  }

  return (
    <Panel>
      <PanelHeader
        title={label}
        hint={missing === 0 ? 'Bu hafta tamam' : `${missing} alan eksik`}
        actions={url && (
          <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">
            Analizi aç <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      />
      <PanelBody className="space-y-4 pt-4">
        {hint && <p className="text-xs text-[var(--color-text-muted)]">{hint}</p>}
        {streams && <StreamRows saved={saved} onChange={setStreamValues} />}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {fields.map((f) => (
            <div key={f.key}>
              <Label htmlFor={`${platform}-${f.key}`}>{f.label}{f.optional ? ' (varsa)' : ''}</Label>
              <Input
                id={`${platform}-${f.key}`}
                inputMode="numeric"
                value={values[f.key]}
                onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                placeholder="—"
              />
            </div>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <Button size="sm" onClick={save} disabled={isPending}>{isPending ? 'Kaydediliyor…' : 'Kaydet'}</Button>
          {message && (
            <span className={message.ok ? 'text-xs text-[var(--color-success)]' : 'text-xs text-[var(--color-error)]'}>{message.text}</span>
          )}
        </div>
      </PanelBody>
    </Panel>
  );
}
