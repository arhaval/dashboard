/**
 * Veri akışı şeridi.
 *
 * Panelin ilk satırı, çünkü diğer bütün sayıların geçerliliği buna bağlı:
 * bir platformun verisi akmıyorsa o platformun ekrandaki her rakamı eski.
 * YouTube yetkisi 23 gün kopuk kaldığında bunu fark eden bir yer yoktu.
 *
 * Şerit üç şey söyler ve başka hiçbir şey söylemez:
 *   1. hangi platformdan ne kadar süredir veri geliyor
 *   2. veri otomatik mi geliyor, elle mi giriliyor
 *   3. bir şey yapılması gerekiyor mu
 *
 * Takip edilmeyen platform (IDLE) kırmızı DEĞİL soluk gösterilir — 3 aydır
 * veri girilmemiş Twitch bir arıza değil, bir karar. Ama gizlenmez de:
 * görünmeyen boşluk, "her şey yolunda" diye okunur.
 */

import Link from 'next/link';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { getPlatformLabel } from '@/lib/utils';
import { cn } from '@/lib/utils';
import type {
  FreshnessSeverity,
  FreshnessSummary,
  PlatformFreshness,
} from '@/constants/data-freshness';

/** Nokta rengi. IDLE dolu daire değil, içi boş çember — alarm değil, yokluk. */
const DOT_CLASS: Record<FreshnessSeverity, string> = {
  OK: 'bg-[var(--color-success)]',
  WARN: 'bg-[var(--color-warning)]',
  ALERT: 'bg-[var(--color-error)]',
  IDLE: 'border border-[var(--color-border-hover)]',
};

const AGE_CLASS: Record<FreshnessSeverity, string> = {
  OK: 'text-[var(--color-text-secondary)]',
  WARN: 'text-[var(--color-warning)]',
  ALERT: 'text-[var(--color-error)]',
  IDLE: 'text-[var(--color-text-muted)]',
};

/**
 * Her platform kendi sınırı olan bir nesne.
 *
 * İlk denemede chip'ler yalnızca boşlukla ayrılmıştı ve bir sonrakinin noktası
 * bir öncekinin yaşına yapışıyordu ("1 gün● Instagram") — yedi platform tek bir
 * dizi gibi okunuyordu. Hafif gömülü zemin ayrımı boşluğa bırakmıyor; dar
 * ekranda satır kaydığında da hangi sayının hangi platforma ait olduğu belli.
 */
function Chip({ item, hideWhenNarrow }: { item: PlatformFreshness; hideWhenNarrow: boolean }) {
  const idle = item.severity === 'IDLE';
  return (
    <span
      // Nokta tek başına anlam taşımasın: tooltip her zaman tam cümleyi verir.
      title={`${getPlatformLabel(item.platform)} — ${item.detail}${
        item.mode === 'MANUAL' ? ' (elle girilen veri)' : ''
      }`}
      className={cn(
        'items-center gap-2 whitespace-nowrap',
        'rounded-[var(--radius-sm)] px-2.5 py-1',
        idle ? 'bg-[var(--color-bg-tertiary)]/60' : 'bg-[var(--color-bg-tertiary)]',
        // Dar ekranda takip edilmeyenler gizlenir: başlık zaten sayılarını
        // veriyor, yedi chip'i alt alta sarmak şeridi beş satır yapıyordu.
        hideWhenNarrow ? 'hidden sm:inline-flex' : 'inline-flex'
      )}
    >
      <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', DOT_CLASS[item.severity])} />
      <span
        className={cn(
          'text-xs font-medium',
          idle ? 'text-[var(--color-text-muted)]' : 'text-[var(--color-text-primary)]'
        )}
      >
        {getPlatformLabel(item.platform)}
      </span>
      <span className={cn('font-mono text-xs', AGE_CLASS[item.severity])}>{item.age}</span>
    </span>
  );
}

/** Uyarı satırı — yalnızca gerçekten bir şey bozukken görünür. */
function WarningLine({
  platforms,
  summary,
}: {
  platforms: PlatformFreshness[];
  summary: FreshnessSummary;
}) {
  if (summary.severity !== 'ALERT' && summary.severity !== 'WARN') return null;

  const worst = platforms.find((p) => p.severity === summary.severity);
  if (!worst) return null;

  const others = summary.offenders.length - 1;
  const alert = summary.severity === 'ALERT';

  return (
    <p
      className={cn(
        'mt-3 flex items-start gap-2 border-t border-[var(--color-border)] pt-3 text-xs',
        alert ? 'text-[var(--color-error)]' : 'text-[var(--color-warning)]'
      )}
    >
      <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
      <span>
        <span className="font-medium">{getPlatformLabel(worst.platform)}:</span> {worst.detail}
        {others > 0 && (
          <span className="text-[var(--color-text-muted)]">
            {' '}
            ve {others} platform daha.
          </span>
        )}
        {summary.needsAction && (
          <Link
            href="/social"
            className="ml-1 font-medium text-[var(--color-accent)] hover:underline"
          >
            Bağlantıları aç
          </Link>
        )}
      </span>
    </p>
  );
}

export function DataFreshnessStrip({
  platforms,
  summary,
  className,
}: {
  platforms: PlatformFreshness[];
  summary: FreshnessSummary;
  className?: string;
}) {
  if (platforms.length === 0) return null;

  const idleCount = summary.idle.length;
  // Hepsi takip edilmiyorsa dar ekranda şerit tamamen boşalmasın.
  const hasActive = platforms.some((p) => p.severity !== 'IDLE');

  return (
    <Card className={cn('px-4 py-3', className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h2 className="text-[11px] font-semibold uppercase tracking-widest text-[var(--color-text-muted)]">
          Veri Akışı
          {idleCount > 0 && (
            <span className="ml-2 font-normal normal-case tracking-normal">
              · {idleCount} platform takip edilmiyor
            </span>
          )}
        </h2>
        <Link
          href="/social"
          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-accent)]"
        >
          Sosyal medya
          <ArrowRight className="h-3 w-3" aria-hidden />
        </Link>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        {platforms.map((item) => (
          <Chip
            key={item.platform}
            item={item}
            hideWhenNarrow={hasActive && item.severity === 'IDLE'}
          />
        ))}
      </div>

      <WarningLine platforms={platforms} summary={summary} />
    </Card>
  );
}
