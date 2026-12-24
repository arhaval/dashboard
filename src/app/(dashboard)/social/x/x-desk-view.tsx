/**
 * X Masası'nın görünümü. Veriyi sayfa verir; burası yalnızca dizer.
 *
 * Haber masası en üstte: ekranın günlük işi bu. Hesabın sayıları ve konular
 * altında kalır; onlara her gün değil arada bakılır. Tweet listesi YOKTUR
 * (kullanıcı kararı 2026-12-20: "kalabalık olsun istemiyorum").
 */

import { MessageSquare } from 'lucide-react';
import { firstPicks } from '@/lib/x-forecast';
import { EmptyState } from '@/components/ui/empty-state';
import { NEWS_MAX, NEWS_STEP, type NewsFilter, type XDeskView } from '@/services/x-desk.service';
import { DeskImpact } from './desk-impact';
import { LearnedPanel } from './learned-panel';
import { OwnContent } from './own-content';
import { NewsDesk } from './news-desk';
import { PulseSection } from './pulse-section';
import { TopicsSection } from './topics-section';

/** Konu adı → tweet'lerimizdeki katı; karne önce ilgi göreni önerir. */
const interestOf = (topics: XDeskView['topics']) =>
  Object.fromEntries(topics.flatMap((s) => s.topics.map((t) => [t.label.toLowerCase(), t.ratio])));

export function XDeskViewPanel({ view, isAdmin, filter, limit }: {
  view: XDeskView;
  isAdmin: boolean;
  filter: NewsFilter;
  limit: number;
}) {
  const more = view.newsCounts[filter] > view.news.length && limit < NEWS_MAX;
  return (
    <div className="space-y-6">
      <NewsDesk
        news={view.news}
        openNews={view.openNews}
        counts={view.newsCounts}
        filter={filter}
        today={view.day}
        picks={filter === 'skip' || filter === 'shared' ? [] : firstPicks(view.news, Date.parse(view.now)).map((n) => n.id)}
        benchmarks={view.benchmarks}
        isAdmin={isAdmin}
        nextLimit={more ? limit + NEWS_STEP : null}
      />
      {isAdmin && <OwnContent rows={view.series} now={view.now} interest={interestOf(view.topics)} />}
      {view.hasTweets ? (
        <div className="space-y-2">
          <PulseSection view={view} />
          <LearnedPanel learned={view.learned} />
          <DeskImpact groups={view.impact} />
          <TopicsSection topics={view.topics} />
        </div>
      ) : (
        <EmptyState
          icon={MessageSquare}
          title="Tweet verisi henüz gelmedi"
          text="Grok her gece son 14 günün tweet'lerini yazıyor. İlk yükleme düşünce bugünün özeti, haftanın tweet'i ve konular burada görünecek."
        />
      )}
    </div>
  );
}
