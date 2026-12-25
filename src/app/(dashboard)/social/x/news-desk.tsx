'use client';

/**
 * Haber masası: solda akış, sağda seçili haber. Karar verilince sıradaki
 * haber açılır; yanlış karar üstteki çubuktan geri alınır. Telefonda haber
 * tam ekran pencerede açılır.
 *
 * Geniş ekranda masa ekrana sığar. İki sütun kendi içinde kayar ama tekerleği
 * tutmaz (`overscroll-contain` yok): sonuna gelince sayfa kaymaya devam eder.
 *
 * Bildirimden gelen haber (?acik=<id>) listede olmasa da açılır: günler sonra
 * basılmış ya da kararı verilmiş olabilir.
 */

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Radio } from 'lucide-react';
import { buttonClass } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { FilterLink } from '@/components/ui/filter-chip';
import { useLiveRefresh } from '@/hooks/use-live-refresh';
import { useMediaQuery } from '@/hooks/use-media-query';
import { clockTR, dayLabel, parseHeadline } from '@/lib/news-wire';
import { afterLayersClose } from '@/lib/overlay-history';
import { cn } from '@/lib/utils';
import { trDayOf } from '@/lib/utils/dates';
import type { Benchmark } from '@/lib/x-benchmarks';
import type { NewsCounts, NewsDecision, NewsFilter, NewsItem } from '@/services/x-desk.service';
import { decideNews } from './actions';
import { DECISION_LABELS, UndoBar, useNewsAction } from './news-actions';
import { NewsStory, NewsStoryActions } from './news-story';
import { NewsWireList } from './news-wire-list';

const FILTERS: { key: NewsFilter; label: string; empty: string }[] = [
  { key: 'pending', label: 'Bugün', empty: 'Bugün karar bekleyen haber yok' },
  { key: 'old', label: 'Dün', empty: 'Dünden kalan haber yok' },
  { key: 'take', label: DECISION_LABELS.take, empty: 'Girdiğimiz haber yok' },
  { key: 'skip', label: DECISION_LABELS.skip, empty: 'Girmediğimiz haber yok' },
];
/** Masa açık dururken bu aralıkla kendini tazeler. */
const REFRESH_MS = 2 * 60_000;
const hrefOf = (f: NewsFilter) => (f === 'pending' ? '/social/x' : `/social/x?haber=${f}`);

export function NewsDesk({ news: byTime, picks, openNews, counts, filter, today, benchmarks, isAdmin, nextLimit }: {
  news: NewsItem[];
  /** "Önce bunlar": bizde tutma ihtimali en yüksek taze haberler. */
  picks: string[];
  openNews: NewsItem | null;
  counts: NewsCounts;
  filter: NewsFilter;
  today: string;
  benchmarks: Benchmark[];
  isAdmin: boolean;
  /** "Daha eskiler" kaç habere çıksın; hepsi geldiyse null. */
  nextLimit: number | null;
}) {
  const router = useRouter();
  // Ekrandaki sıra: önce seçilenler, sonra saat sırası.
  const first = picks.flatMap((id) => byTime.filter((n) => n.id === id));
  const news = [...first, ...byTime.filter((n) => !picks.includes(n.id))];
  const wide = useMediaQuery('(min-width: 1024px)');
  const [picked, setPicked] = useState(openNews?.id ?? null);
  const [last, setLast] = useState<{ news: NewsItem; decision: NewsDecision } | null>(null);

  // Panel açıkken yeni bir bildirime basılırsa adres değişir, o haber açılır.
  const [seen, setSeen] = useState(picked);
  const incoming = openNews?.id ?? null;
  if (incoming !== seen) {
    setSeen(incoming);
    if (incoming) setPicked(incoming);
  }

  const chosen = news.find((n) => n.id === picked) ?? (openNews?.id === picked ? openNews : null);
  const shown = chosen ?? news[0] ?? null;

  // Yanda okunan haber sabit kalsın: yeni haber listenin başına gelince seçim kaymaz.
  useLiveRefresh(REFRESH_MS, () => { if (wide && shown) setPicked(shown.id); });

  function close() {
    setPicked(null);
    if (openNews) afterLayersClose(() => router.replace(hrefOf(filter), { scroll: false }));
  }

  function decided(item: NewsItem, decision: NewsDecision | null) {
    setLast(decision ? { news: item, decision } : null);
    if (!wide) return close();
    const i = news.findIndex((n) => n.id === item.id);
    setPicked((news[i + 1] ?? news[i - 1])?.id ?? null);
  }

  /** "X'te yaz" haberi girmek demektir: haber "Bugün"den düşer, yanlışsa üstten geri alınır. */
  const { pending: marking, error: markError, run } = useNewsAction();
  function composed(item: NewsItem) {
    // decideNews aynı kararı ikinci kez alınca kaldırır; verilmiş karara dokunulmaz.
    if (!isAdmin || marking || item.decision === 'take') return;
    run(() => decideNews(item.id, 'take'), () => decided(item, 'take'));
  }

  const story = (item: NewsItem, showHeadline: boolean) => <NewsStory news={item} today={today} benchmarks={benchmarks} isAdmin={isAdmin} showHeadline={showHeadline} onCompose={() => composed(item)} />;

  return (
    <section aria-labelledby="haber-masasi" className={cn('surface-card overflow-hidden', shown && 'lg:flex lg:h-[clamp(440px,calc(100dvh-168px),960px)] lg:flex-col')}>
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-[var(--color-border)] px-4 py-4">
        <div>
          <h2 id="haber-masasi" className="text-[22px] font-medium leading-tight text-[var(--color-text-primary)]">Haber masası</h2>
          {counts.latestAt && (
            <p className="mt-1 flex items-center gap-1.5 text-[13px] text-[var(--color-text-muted)]">
              <Radio className="h-3.5 w-3.5" aria-hidden />
              Son haber {dayLabel(trDayOf(counts.latestAt), today).toLocaleLowerCase('tr')} {clockTR(counts.latestAt)}
            </p>
          )}
        </div>
        <nav aria-label="Haber listesi" className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => <FilterLink key={f.key} href={hrefOf(f.key)} active={filter === f.key} count={counts[f.key]}>{f.label}</FilterLink>)}
        </nav>
      </header>
      {last && <UndoBar key={last.news.id} {...last} onUndone={(id) => { setLast(null); if (wide) setPicked(id); }} />}

      {markError && <p role="alert" className="border-b border-[var(--color-border)] px-4 py-2 text-xs text-[var(--color-error)]">{markError}</p>}

      {!shown ? (
        <div className="flex flex-col items-center gap-1 px-4 py-14 text-center">
          <p className="text-[17px] text-[var(--color-text-primary)]">{FILTERS.find((f) => f.key === filter)?.empty}</p>
          <p className="text-sm text-[var(--color-text-muted)]">Grok saat başı tarıyor; yeni haber gelince burada açılır.</p>
          {filter === 'pending' && counts.old > 0 && (
            <Link href={hrefOf('old')} className={buttonClass({ size: 'sm', variant: 'secondary', className: 'mt-4' })}>Dünkü {counts.old} habere bak</Link>
          )}
        </div>
      ) : (
        <div className="lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(300px,2fr)_minmax(0,3fr)]">
          <div className="pb-2 lg:overflow-y-auto lg:border-r lg:border-[var(--color-border)]">
            <NewsWireList news={news} pickCount={first.length} today={today} selectedId={wide ? shown.id : null} onSelect={setPicked} />
            {nextLimit && (
              <Link href={`${hrefOf(filter)}${filter === 'pending' ? '?' : '&'}adet=${nextLimit}`} scroll={false}
                className={buttonClass({ size: 'sm', variant: 'ghost', className: 'mx-4 mt-2' })}>
                Daha eskiler ({counts[filter] - news.length})
              </Link>
            )}
          </div>
          <div className="hidden min-h-0 flex-col lg:flex">
            <div key={shown.id} className="min-h-0 flex-1 overflow-y-auto p-6">{story(shown, true)}</div>
            {isAdmin && <div className="border-t border-[var(--color-border)] px-6 py-3"><NewsStoryActions key={shown.id} news={shown} onDecided={decided} /></div>}
          </div>
        </div>
      )}

      {!wide && chosen && (
        <Dialog open onClose={close} title={parseHeadline(chosen.title).text}
          className="max-sm:h-full sm:max-w-2xl"
          footer={isAdmin ? <NewsStoryActions news={chosen} onDecided={decided} /> : undefined}>
          {story(chosen, false)}
        </Dialog>
      )}
    </section>
  );
}
