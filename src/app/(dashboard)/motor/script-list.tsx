'use client';

import * as React from 'react';
import { useActionTransition } from '@/hooks/use-action-transition';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import {
  STATUS_META,
  PLATFORM_OPTIONS,
  PLATFORM_LABELS,
  DEFAULT_PLATFORM,
  DRAFT_SAFETY_NOTE,
  type EnginePlatform,
  type FormatDTO,
  type ScriptDTO,
  type ScriptPrefill,
} from './engine.constants';
import { DurationSelect } from './duration-select';
import { createScript } from './actions';
import { Textarea } from '@/components/ui/textarea';
import { PageAction } from '@/components/layout/page-action';

export function ScriptList({
  scripts,
  formats,
  prefill,
}: {
  scripts: ScriptDTO[];
  formats: FormatDTO[];
  prefill?: ScriptPrefill;
}) {
  const router = useRouter();
  const [showForm, setShowForm] = React.useState(scripts.length === 0 || Boolean(prefill));
  const [isPending, startTransition] = useActionTransition();
  const [err, setErr] = React.useState<string | null>(null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr(null);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await createScript(fd);
      if (res.error) setErr(res.error);
      else if (res.id) router.push(`/motor/${res.id}`);
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <span className="text-sm text-[var(--color-text-secondary)]">{scripts.length} metin</span>
        <PageAction>
          <Button onClick={() => setShowForm((v) => !v)} variant={showForm ? 'secondary' : 'default'}>
            {showForm ? 'Vazgeç' : <><Plus className="h-4 w-4" /> Yeni Metin</>}
          </Button>
        </PageAction>
      </div>

      {showForm && (
        <form
          onSubmit={onSubmit}
          className="surface-card p-4 space-y-3"
        >
          <div className="grid gap-2 md:grid-cols-2">
            <div>
              <label className="text-xs text-[var(--color-text-muted)]">İçerik adı *</label>
              <Input name="title" required defaultValue={prefill?.title} placeholder="Panelde bulmak için — ör. XANTARES efsane" />
            </div>
            <div>
              <label className="text-xs text-[var(--color-text-muted)]">Konu / Bağlam (opsiyonel)</label>
              <Input name="topic" defaultValue={prefill?.topic} placeholder="AI’ya kısa açıklama — çoğu zaman gerekmez" />
            </div>
            <div>
              <label className="text-xs text-[var(--color-text-muted)]">Format *</label>
              <Select name="format_id" defaultValue="" required>
                <option value="" disabled>
                  — Format seç —
                </option>
                {formats.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-[var(--color-text-muted)]">Platform</label>
                <Select name="platform" defaultValue={prefill?.platform ?? DEFAULT_PLATFORM}>
                  <option value="">—</option>
                  {PLATFORM_OPTIONS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="text-xs text-[var(--color-text-muted)]">Hedef süre *</label>
                <DurationSelect name="target_duration" required />
              </div>
            </div>
          </div>
          <div>
            <label className="text-xs text-[var(--color-text-muted)]">Taslak metin *</label>
            <p className="mb-1.5 mt-0.5 rounded-[var(--radius-md)] border border-[var(--color-info)] bg-[var(--color-info-muted)] px-3 py-1.5 text-xs text-[var(--color-info)]">
              {DRAFT_SAFETY_NOTE}
            </p>
            <Textarea
              name="draft_text"
              rows={6}
              defaultValue={prefill?.draftText}
              placeholder="Tam taslağını buraya yapıştır (300-500 kelime olabilir). AI yalnızca burada ve ek bilgilerde yazanı kullanır."
            />
          </div>
          <div>
            <label className="text-xs text-[var(--color-text-muted)]">Ek nesnel bilgiler (opsiyonel)</label>
            <Textarea
              name="source_facts"
              rows={2}
              placeholder="Yalnızca gerçekten gerekiyorsa: taslakta olmayan doğrulanmış bilgiler (tarih, sayı, isim…)"
            />
          </div>
          {err && <p className="text-sm text-[var(--color-error)]">{err}</p>}
          <Button type="submit" disabled={isPending}>
            {isPending ? 'Kaydediliyor…' : 'Taslağı Kaydet'}
          </Button>
        </form>
      )}

      {scripts.length > 0 && (
        <div className="grid gap-2.5">
          {scripts.map((s) => {
            const meta = STATUS_META[s.status];
            return (
              <Link
                key={s.id}
                href={`/motor/${s.id}`}
                className="flex items-center justify-between gap-3 surface-card px-4 py-3 hover:border-[var(--color-border-hover)] transition-colors"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-[var(--color-text-primary)]">
                    {s.title}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--color-text-muted)]">
                    {s.format_label && <span>{s.format_label}</span>}
                    {s.platform && <span>· {PLATFORM_LABELS[s.platform as EnginePlatform] ?? s.platform}</span>}
                    {s.target_duration && <span>· {s.target_duration}</span>}
                  </div>
                </div>
                <span
                  className="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium"
                  style={{ backgroundColor: meta.bg, color: meta.color }}
                >
                  {meta.label}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
