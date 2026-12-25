'use client';

/**
 * Seçili haber. Geniş ekranda akışın yanında, telefonda pencerede çizilir.
 * Sıra okunma sırasıdır: güvenilir mi → ne oldu → ne atacağız → neden.
 */

import { Fragment, useMemo } from 'react';
import { ExternalLink, Hourglass } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { buttonClass } from '@/components/ui/button';
import { DISPLAY_LABELS, NOTE_LABELS, linkify, parseNewsDraft, stripAdvice } from '@/lib/news-draft';
import { clockTR, dayLabel, parseConfidence, parseHeadline } from '@/lib/news-wire';
import { hostOf } from '@/lib/utils';
import { trDayOf } from '@/lib/utils/dates';
import type { Benchmark } from '@/lib/x-benchmarks';
import type { NewsDecision, NewsItem } from '@/services/x-desk.service';
import { DraftTweet } from './draft-tweet';
import { DECISION_LABELS, MoveToPoolButton, NewsDecisionButtons } from './news-actions';
import { LinkTweetForm, SharedTweets } from './shared-tweets';
import { NewsBenchmarks } from './news-benchmarks';
import { ForecastLine } from './forecast-line';
import { ConfidenceMark } from './news-wire-list';

/** Metindeki adresleri tıklanabilir yapar. */
function Linked({ text }: { text: string }) {
  return linkify(text).map((p, i) => p.href
    ? <a key={i} href={p.href} target="_blank" rel="noopener noreferrer" className="break-all text-[var(--color-text-primary)] underline underline-offset-2">{hostOf(p.href)}</a>
    : <Fragment key={i}>{p.text}</Fragment>);
}

export function NewsStory({ news, today, benchmarks, isAdmin, showHeadline, onCompose }: {
  news: NewsItem;
  today: string;
  benchmarks: Benchmark[];
  isAdmin: boolean;
  /** Pencerede başlık zaten üstte durur. */
  showHeadline: boolean;
  onCompose: () => void;
}) {
  const draft = useMemo(() => parseNewsDraft(news.draftText), [news.draftText]);
  const confidence = parseConfidence(news.confidence);
  const headline = parseHeadline(news.title);
  const notes = draft.fields.filter((f) => NOTE_LABELS.includes(f.label));
  // Grok biçimi değiştirirse hiçbir şey kaybolmasın: ham metin gösterilir.
  const shared = news.tweets.length > 0;
  // Tweet'i atılmış haber, düğmeye basılmamış olsa da girilmiştir.
  const decision = shared ? 'take' : news.decision;
  const unparsed = notes.length === 0 && !draft.summary && !draft.tweet ? news.draftText : null;

  return (
    <div>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[var(--color-text-muted)]">
        {decision && <Badge size="sm" tone={decision === 'take' ? 'success' : 'neutral'}>{DECISION_LABELS[decision]}</Badge>}
        {confidence && <ConfidenceMark confidence={confidence} />}
        <span className="tabular-nums">{dayLabel(trDayOf(news.createdAt), today)} {clockTR(news.createdAt)}</span>
        {news.sourceUrl && (
          <a href={news.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">
            {hostOf(news.sourceUrl)} <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </a>
        )}
        {headline.rivalFirst && <span className="text-[var(--color-error)]">Rakip önce paylaştı</span>}
      </p>
      {showHeadline && (
        <h3 className="mt-3 max-w-[36ch] text-balance text-[26px] font-medium leading-[1.18] text-[var(--color-text-primary)]">{headline.text}</h3>
      )}
      {(draft.summary || unparsed) && (
        <p className="mt-3 max-w-[68ch] whitespace-pre-wrap break-words text-[15px] leading-relaxed text-[var(--color-text-secondary)]">
          <Linked text={draft.summary || unparsed || ''} />
        </p>
      )}
      {confidence?.detail && (
        <p className="mt-2 max-w-[68ch] text-[13px] leading-relaxed text-[var(--color-text-muted)]">{confidence.label}: {confidence.detail}</p>
      )}

      {draft.advice === 'BEKLE' && !shared && (
        <p className="mt-5 flex items-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-warning-muted)] px-3 py-2 text-[13px] text-[var(--color-warning)]">
          <Hourglass className="h-4 w-4 flex-shrink-0" aria-hidden /> Grok şimdilik beklemeyi öneriyor; sebebi aşağıda.
        </p>
      )}
      {news.forecast && !shared && <ForecastLine forecast={news.forecast} />}
      <div className="mt-5">
        {shared ? <SharedTweets news={news} isAdmin={isAdmin} /> : draft.tweet
          ? <DraftTweet text={draft.tweet} tone={confidence?.tone ?? 'neutral'} onCompose={onCompose} />
          : <p className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border-hover)] px-4 py-3 text-[13px] text-[var(--color-text-muted)]">Bu haber için hazır tweet gelmedi.</p>}
        {/* Eşleşme gece kendiliğinden kurulur; yalnız "girdik" denip tweet'i bulunamayanda sorulur. */}
        {isAdmin && !shared && news.decision === 'take' && <LinkTweetForm key={news.id} newsId={news.id} />}
      </div>

      {notes.length > 0 && (
        <dl className="mt-6 divide-y divide-[var(--color-border)] border-t border-[var(--color-border)]">
          {notes.map((f) => (
            <div key={f.label} className="grid gap-1 py-4 xl:grid-cols-[150px_minmax(0,1fr)] xl:gap-4">
              <dt className="text-[13px] text-[var(--color-text-muted)]">{DISPLAY_LABELS[f.label] ?? f.label}</dt>
              <dd className="max-w-[68ch] break-words text-sm leading-relaxed text-[var(--color-text-secondary)]">
                <Linked text={f.label === 'Öneri' ? stripAdvice(f.value) : f.value} />
                {f.label === 'Öneri' && <NewsBenchmarks reason={f.value} benchmarks={benchmarks} />}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

/** Haberin karar çubuğu; içerik kayarken yerinde durur. Yalnız yönetici. */
export function NewsStoryActions({ news, onDecided }: {
  news: NewsItem;
  onDecided: (news: NewsItem, decision: NewsDecision | null) => void;
}) {
  return (
    <div className="grid grid-cols-2 items-center gap-2 sm:max-lg:flex xl:flex">
      {/* Tweet'i atılmış haberin kararı verilmiştir. */}
      {news.tweets.length === 0 && <NewsDecisionButtons news={news} onDecided={onDecided} />}
      <a href={`/motor?fikir=${news.id}`} className={buttonClass({ size: 'sm', variant: 'ghost', className: 'sm:max-lg:ml-auto xl:ml-auto' })}>Metin yaz</a>
      <MoveToPoolButton ideaId={news.id} />
    </div>
  );
}
