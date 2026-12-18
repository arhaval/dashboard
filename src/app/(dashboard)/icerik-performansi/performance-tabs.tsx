'use client';

/**
 * İçerik Performansı — üç görünüm:
 *   Ne tutuyor?   : tutan / tutmayan konu, tür ve formatlar (varsayılan)
 *   İçerik Bazlı  : aynı üretimin bütün platformlardaki BİRLEŞİK etkisi (yeni)
 *   Platform Bazlı: platform platform tek tek yayınlar (mevcut ekran, aynen korundu)
 */

import { useState } from 'react';
import { Youtube, Instagram, Layers, Columns3, TrendingUp } from 'lucide-react';
import { SegmentedControl } from '@/components/ui/tabs';
import { ContentPerformanceGrid } from './content-performance-grid';
import { InstagramPerformanceGrid } from './instagram-performance-grid';
import { ContentImpactView } from './content-impact-view';
import type { ScoredVideo } from './perf.constants';
import type { ScoredMedia } from './ig-perf.constants';
import type { ContentImpactPage } from './content-impact.constants';
import type { PlatformHealth } from './integration-health.constants';
import { IntegrationHealthBanner } from './integration-health-banner';
import { WhatWorksView } from './what-works-view';
import type { WhatWorks } from '@/lib/what-works';
import type { ForecastAccuracy } from '@/lib/content-forecast';

interface Props {
  videos: ScoredVideo[];
  media: ScoredMedia[];
  commentsEnabled: boolean;
  authorsByExternalId: Record<string, string>;
  /** Sunucuda toplanmış İLK sayfa — filtre değişimini server action karşılar. */
  impactPage: ContentImpactPage;
  /** Platform bağlantı durumları. */
  health: PlatformHealth[];
  /** Tutan / tutmayan özeti (sunucuda hesaplanır). */
  whatWorks: WhatWorks;
  /** "Tutar mı?" tahmininin geçmişteki isabeti. */
  forecastAccuracy: ForecastAccuracy | null;
}

export function PerformanceTabs({ videos, media, commentsEnabled, authorsByExternalId, impactPage, health, whatWorks, forecastAccuracy }: Props) {
  const [mode, setMode] = useState<'works' | 'content' | 'platform'>('works');
  const [tab, setTab] = useState<'youtube' | 'instagram'>('youtube');

  const modes = [
    { id: 'works' as const, label: 'Ne tutuyor?', icon: TrendingUp, count: undefined },
    { id: 'content' as const, label: 'İçerik Bazlı', icon: Layers, count: impactPage.grandTotal },
    { id: 'platform' as const, label: 'Platform Bazlı', icon: Columns3, count: videos.length + media.length },
  ];

  const tabs = [
    { id: 'youtube' as const, label: 'YouTube', icon: Youtube, count: videos.length },
    { id: 'instagram' as const, label: 'Instagram', icon: Instagram, count: media.length },
  ];

  return (
    <div>
      <IntegrationHealthBanner health={health} />

      {/* Görünüm seçimi */}
      <SegmentedControl
        className="mb-4"
        items={modes.map(({ id, label, icon, count }) => ({ key: id, label, icon, count, active: mode === id, onClick: () => setMode(id) }))}
      />

      {mode === 'works' ? (
        <WhatWorksView data={whatWorks} accuracy={forecastAccuracy} />
      ) : mode === 'content' ? (
        <ContentImpactView initialPage={impactPage} />
      ) : (
        <>
          <SegmentedControl
            className="mb-4"
            items={tabs.map(({ id, label, icon, count }) => ({ key: id, label, icon, count, active: tab === id, onClick: () => setTab(id) }))}
          />

          {tab === 'youtube' ? (
            <ContentPerformanceGrid videos={videos} commentsEnabled={commentsEnabled} authorsByExternalId={authorsByExternalId} />
          ) : (
            <InstagramPerformanceGrid media={media} commentsEnabled={commentsEnabled} authorsByExternalId={authorsByExternalId} />
          )}
        </>
      )}
    </div>
  );
}
