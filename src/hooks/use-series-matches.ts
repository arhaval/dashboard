'use client';

/**
 * Karne serisinin maçları. arhaval.com'dan TARAYICIDA okunur: sitenin bot
 * koruması panelin sunucusunu kesiyor (bkz. services/gorsel-mac.service.ts).
 */

import { useEffect, useState } from 'react';
import type { SeriesMatch } from '@/lib/x-series';
import { gorselMacService } from '@/services/gorsel-mac.service';

export type SeriesMatches = { state: 'loading' } | { state: 'ready'; matches: SeriesMatch[] } | { state: 'error' };

export function useSeriesMatches(days: number): SeriesMatches {
  const [result, setResult] = useState<SeriesMatches>({ state: 'loading' });
  useEffect(() => {
    let cancelled = false;
    gorselMacService.oyuncuMaclari(days)
      .then((matches) => { if (!cancelled) setResult({ state: 'ready', matches }); })
      .catch(() => { if (!cancelled) setResult({ state: 'error' }); });
    return () => { cancelled = true; };
  }, [days]);
  return result;
}
