/** Haberin bizde tutma ihtimali ve gerekçesi. Puan gerekçesiz gösterilmez. */

import { Badge, type BadgeTone } from '@/components/ui/badge';
import { InfoHint } from '@/components/ui/info-hint';
import { formatRatio } from '@/lib/what-works';
import { WORKS_RATIO } from '@/lib/x-desk';
import type { XForecastLevel } from '@/lib/x-forecast';
import type { NewsForecast } from '@/services/x-desk.service';

// Alt sıra uyarı rengi almaz: sınamada orta ile alt sıra birbirinden ayrılmadı,
// model iyiyi seçiyor ama kötüyü eleyemiyor.
const LEVEL: Record<XForecastLevel, { label: string; tone: BadgeTone }> = {
  strong: { label: 'Öne çıkıyor', tone: 'success' },
  medium: { label: 'Orta sırada', tone: 'neutral' },
  weak: { label: 'Alt sırada', tone: 'neutral' },
};
const INFO = 'Son haberler kendi aralarında sıralanır: üst, orta ve alt üçte bir. Puan, metindeki isimlerin ve anlatımın geçmiş tweet\'lerimizde nasıl gittiğinden çıkar. Öne çıkanlar gerçekten daha iyi gidiyor; alt sıradaki haber tutmaz demek değildir. Görseli ve paylaşım saatini görmez.';

export function ForecastLine({ forecast }: { forecast: NewsForecast }) {
  const { label, tone } = LEVEL[forecast.level];
  return (
    <div className="mt-5 text-[13px]">
      <p className="flex items-center gap-2 text-[var(--color-text-secondary)]">
        Sende tutar mı <Badge size="sm" tone={tone}>{label}</Badge> <InfoHint text={INFO} />
      </p>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[var(--color-text-muted)]">
        {forecast.reasons.map((r) => (
          <li key={r.label}>
            {r.label} <b className={`font-medium tabular-nums ${r.ratio >= WORKS_RATIO ? 'text-[var(--color-success)]' : 'text-[var(--color-warning)]'}`}>{formatRatio(r.ratio)}</b>
          </li>
        ))}
        {forecast.reasons.length === 0 && <li>Belirgin tek bir sebep yok; puan metnin genelinden geliyor.</li>}
      </ul>
    </div>
  );
}
