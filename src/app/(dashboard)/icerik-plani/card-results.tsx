/**
 * Kartın bağlı videolarının sonucu: izlenme, kanal ortancasına göre kat,
 * Reels'te ilk 3 saniyede geçenler, izlenen yüzde. Bağ her sabah kendiliğinden
 * kurulur (`content-match.service.ts`); veri yoksa kutu çizilmez.
 */

import { ExternalLink } from 'lucide-react';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { InfoHint } from '@/components/ui/info-hint';
import { compactTR } from '@/lib/utils/formatters';
import { MIN_AGE_DAYS, formatRatio, ratioVerdict } from '@/lib/what-works';
import type { CardResult } from '@/lib/content-match';

const PLATFORM: Record<CardResult['platform'], string> = { INSTAGRAM: 'Instagram', YOUTUBE: 'YouTube' };
const TONE: Record<ReturnType<typeof ratioVerdict>, BadgeTone> = { works: 'success', fails: 'error', even: 'neutral' };

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] text-[var(--color-text-muted)]">{label}</p>
      <p className="text-sm font-medium tabular-nums text-[var(--color-text-primary)]">{value}</p>
    </div>
  );
}

export function CardResults({ results }: { results: CardResult[] }) {
  if (results.length === 0) return null;
  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--color-border)]">
      <div className="flex items-center gap-1.5 border-b border-[var(--color-border)] px-3 py-2">
        <p className="text-xs font-semibold text-[var(--color-text-primary)]">Sonuç</p>
        <InfoHint text={`Kat: izlenme, aynı türün son bir yıllık ortanca izlenmesine bölünür. ${MIN_AGE_DAYS} günden yeni videoda kat yazılmaz, izlenme henüz oturmadı.`} />
      </div>
      <ul className="divide-y divide-[var(--color-border)]">
        {results.map((r) => (
          <li key={r.platform} className="space-y-2 px-3 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <a href={r.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-primary)] hover:underline">
                {PLATFORM[r.platform]} <ExternalLink className="h-3 w-3" />
              </a>
              {r.ratio != null
                ? <Badge size="sm" tone={TONE[ratioVerdict(r.ratio)]}>{formatRatio(r.ratio)}</Badge>
                : <Badge size="sm" tone="info">Oturuyor</Badge>}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Figure label="İzlenme" value={r.views != null ? compactTR(r.views) : '—'} />
              {r.platform === 'INSTAGRAM' && <Figure label="İlk 3 sn'de geçen" value={r.skipRate != null ? `%${Math.round(r.skipRate)}` : '—'} />}
              <Figure label="İzlenen" value={r.watchPct != null ? `%${r.watchPct}` : '—'} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
