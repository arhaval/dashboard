'use client';

/**
 * Haber akışı: solda saat rayı, rayın üstünde haberin güveni (renkli nokta),
 * sağda başlık. Yalnız istisna yazılır ("Bekle", "Rakip önce"): haberlerin
 * neredeyse hepsi "paylaş" geldiği için onu tekrarlamak hiçbir şey ayırmıyor.
 */

import type { KeyboardEvent } from 'react';
import { clockTR, dayLabel, groupByDay, parseConfidence, parseHeadline, type Confidence } from '@/lib/news-wire';
import { cn, hostOf } from '@/lib/utils';
import { compactTR } from '@/lib/utils/formatters';
import { formatRatio } from '@/lib/what-works';
import type { NewsItem } from '@/services/x-desk.service';

const DOT: Record<Confidence['tone'], string> = {
  success: 'bg-[var(--color-success)]',
  warning: 'bg-[var(--color-warning)]',
  neutral: 'bg-[var(--color-text-muted)]',
};
const INK: Record<Confidence['tone'], string> = {
  success: 'text-[var(--color-success)]',
  warning: 'text-[var(--color-warning)]',
  neutral: 'text-[var(--color-text-secondary)]',
};

export function ConfidenceMark({ confidence }: { confidence: Confidence }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 font-medium', INK[confidence.tone])}>
      <i className={cn('h-2 w-2 rounded-full', DOT[confidence.tone])} aria-hidden /> {confidence.label}
    </span>
  );
}

/** Yukarı / aşağı ok komşu habere geçer; odakla birlikte haber de açılır. */
function moveFocus(e: KeyboardEvent<HTMLElement>) {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  const rows = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('button[data-news]')];
  const next = rows[rows.indexOf(document.activeElement as HTMLButtonElement) + (e.key === 'ArrowDown' ? 1 : -1)];
  if (!next) return;
  e.preventDefault();
  next.focus();
  next.click();
}

export function NewsWireList({ news, today, selectedId, onSelect }: {
  news: NewsItem[];
  today: string;
  /** Yanda açık olan haber; telefonda yok. */
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div onKeyDown={moveFocus}>
      {groupByDay(news).map((group) => (
        <section key={group.day} aria-label={dayLabel(group.day, today)}>
          <h4 className="z-10 px-4 pb-2 pt-3 lg:sticky lg:top-0 lg:bg-[var(--color-bg-secondary)] lg:py-2 text-xs font-medium text-[var(--color-text-muted)]">
            {dayLabel(group.day, today)}
          </h4>
          <ul>
            {group.items.map((n) => <WireRow key={n.id} news={n} selected={n.id === selectedId} onSelect={onSelect} />)}
          </ul>
        </section>
      ))}
    </div>
  );
}

function WireRow({ news, selected, onSelect }: { news: NewsItem; selected: boolean; onSelect: (id: string) => void }) {
  const confidence = parseConfidence(news.confidence);
  const tone = confidence?.tone ?? 'neutral';
  const { text, rivalFirst } = parseHeadline(news.title);
  return (
    <li className="group/row">
      <button type="button" data-news onClick={() => onSelect(news.id)} aria-current={selected ? 'true' : undefined}
        className={cn('grid w-full grid-cols-[42px_9px_minmax(0,1fr)] gap-x-3 px-4 text-left transition-colors focus-visible:-outline-offset-2',
          selected ? 'bg-[image:var(--surface-nav-active)]' : 'hover:bg-white/[0.03]')}>
        <span className={cn('pt-3 text-[13px] leading-5 tabular-nums', selected ? 'text-[var(--color-text-primary)]' : 'text-[var(--color-text-muted)]')}>
          {clockTR(news.createdAt)}
        </span>
        {/* Ray: haberleri birbirine bağlayan çizgi, üstünde güven noktası */}
        <span className="relative" aria-hidden>
          <i className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-[var(--color-border)] group-first/row:top-[22px] group-last/row:bottom-[calc(100%-22px)]" />
          <i className={cn('absolute left-0 top-[18px] h-[9px] w-[9px] rounded-full ring-4', DOT[tone], selected ? 'ring-[var(--color-border-hover)]' : 'ring-[var(--color-bg-secondary)]')} />
        </span>
        <span className="py-3">
          <span className={cn('line-clamp-3 text-[15px] leading-5', selected ? 'text-[var(--color-text-primary)]' : 'text-[var(--color-text-secondary)] group-hover/row:text-[var(--color-text-primary)]')}>{text}</span>
          <span className="mt-1 flex flex-wrap gap-x-2 text-xs text-[var(--color-text-muted)]">
            {confidence && <span className={tone === 'warning' ? INK.warning : undefined}>{confidence.label}</span>}
            {news.sourceUrl && <span>{hostOf(news.sourceUrl)}</span>}
            {news.advice === 'BEKLE' && news.tweets.length === 0 && <span className="text-[var(--color-warning)]">Bekle</span>}
            {news.tweets[0] && (
              <span className="tabular-nums text-[var(--color-text-primary)]">
                {compactTR(news.tweets[0].impressions)} görüntülenme{news.tweets[0].ratio != null && ` · ${formatRatio(news.tweets[0].ratio)}`}
              </span>
            )}
            {rivalFirst && <span className="text-[var(--color-error)]">Rakip önce</span>}
          </span>
        </span>
      </button>
    </li>
  );
}
