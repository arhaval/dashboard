'use client';

import { Area, AreaChart, ResponsiveContainer } from 'recharts';

/**
 * Rakamın yanındaki minik grafik.
 *
 * Eksen yok, ızgara yok, etiket yok, ipucu yok — okunacak şey rakamın
 * kendisi; bu çizgi yalnızca "nereden gelip nereye gidiyor"u söyler.
 * Panelin "yazı ve tablo" gibi durmasının çaresi büyük bir grafik eklemek
 * değil, her sayının yanına bunlardan koymak.
 *
 * Tek başına anlamı olmadığı için erişilebilirlik ağacından çıkarılıyor:
 * sayı ve değişim yüzdesi zaten metin olarak okunuyor.
 */

export type SparkTone = 'accent' | 'success' | 'error' | 'warning' | 'muted';

const TONE: Record<SparkTone, string> = {
  accent: 'var(--color-accent)',
  success: 'var(--color-success)',
  error: 'var(--color-error)',
  warning: 'var(--color-warning)',
  muted: 'var(--color-text-muted)',
};

export function Sparkline({
  data,
  tone = 'accent',
  height = 40,
  /** Benzersiz olmalı: aynı sayfadaki iki degrade aynı id'yi paylaşamaz. */
  id,
}: {
  data: number[];
  tone?: SparkTone;
  height?: number;
  id: string;
}) {
  // İki noktadan az veriyle çizilecek bir eğri yok; yer tutsun ki kartların
  // yüksekliği oynamasın.
  if (!data || data.length < 2) {
    return <div style={{ height }} aria-hidden="true" />;
  }

  const renk = TONE[tone];
  const points = data.map((v, i) => ({ i, v }));

  return (
    <div style={{ height }} aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={renk} stopOpacity={0.28} />
              <stop offset="100%" stopColor={renk} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey="v"
            stroke={renk}
            strokeWidth={1.75}
            fill={`url(#spark-${id})`}
            isAnimationActive={false}
            dot={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
