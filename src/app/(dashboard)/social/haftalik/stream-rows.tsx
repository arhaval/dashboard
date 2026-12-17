'use client';

/**
 * Kick'te haftanın yayınları: her satır bir yayın (süre, ortalama ve en yüksek
 * izleyici). Toplamlar `streamTotals`'tan; Kick'in Özet'teki düz ortalaması
 * deneme yayınlarıyla bozulduğu için kullanılmaz.
 */

import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { TEST_STREAM_MINUTES, streamTotals, type StreamRow, type WeeklyValues } from '@/lib/social-weekly';

type Draft = { minutes: string; avg: string; peak: string };
const EMPTY: Draft = { minutes: '', avg: '', peak: '' };
const num = (s: string) => Number(s.replace(/[.\s]/g, '').replace(',', '.')) || 0;

interface StreamRowsProps {
  saved: WeeklyValues;
  onChange: (values: WeeklyValues | null) => void;
}

export function StreamRows({ saved, onChange }: StreamRowsProps) {
  const [rows, setRows] = useState<Draft[]>([EMPTY]);
  const filled = rows.filter((r) => r.minutes.trim() !== '');
  const parsed: StreamRow[] = filled.map((r) => ({ minutes: num(r.minutes), avgViewers: num(r.avg), peakViewers: num(r.peak) }));
  const totals = filled.length ? streamTotals(parsed) : null;

  // Toplamı üst forma bildirir; satır yoksa yayın alanları yazılmaz.
  const key = JSON.stringify(totals);
  useEffect(() => { onChange(totals); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (i: number, patch: Partial<Draft>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  return (
    <div className="space-y-2">
      <p className="text-xs text-[var(--color-text-secondary)]">
        Yayınlar sayfasındaki her yayını bir satıra yaz: süre (dakika), ortalama izleyici (Ortalama CCV), en yüksek izleyici.
        {` ${TEST_STREAM_MINUTES} dakikadan kısa deneme yayınları sayılmaz.`}
      </p>
      {rows.map((r, i) => (
        <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] items-center gap-2">
          <Input inputMode="numeric" placeholder="Süre (dk)" aria-label={`${i + 1}. yayın süresi`} value={r.minutes} onChange={(e) => set(i, { minutes: e.target.value })} />
          <Input inputMode="numeric" placeholder="Ort. izleyici" aria-label={`${i + 1}. yayın ortalama izleyici`} value={r.avg} onChange={(e) => set(i, { avg: e.target.value })} />
          <Input inputMode="numeric" placeholder="En yüksek" aria-label={`${i + 1}. yayın en yüksek izleyici`} value={r.peak} onChange={(e) => set(i, { peak: e.target.value })} />
          <Button size="sm" variant="ghost" title="Satırı sil" aria-label="Satırı sil" onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((_, j) => j !== i) : [EMPTY]))}>
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      ))}
      <Button size="sm" variant="secondary" onClick={() => setRows((rs) => [...rs, EMPTY])}>
        <Plus className="h-3.5 w-3.5" /> Yayın ekle
      </Button>
      <p className="text-xs tabular-nums text-[var(--color-text-muted)]">
        {totals
          ? `Yazılacak: ${totals.stream_count} yayın · ${totals.stream_minutes} dk · ort. ${totals.avg_viewers} · zirve ${totals.peak_viewers}`
          : typeof saved.stream_count === 'number'
            ? `Kayıtlı: ${saved.stream_count} yayın · ${saved.stream_minutes ?? 0} dk · ort. ${saved.avg_viewers ?? 0} · zirve ${saved.peak_viewers ?? 0}`
            : 'Bu hafta yayın yoksa tek satıra 0 yaz.'}
      </p>
    </div>
  );
}
