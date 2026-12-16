'use client';

/**
 * Finance Charts
 * BarChart for monthly income/expense trend
 * DonutChart for category breakdown
 */

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { CHART_TOOLTIP } from './chart-tooltip';

// ─────────────────────────────────────────────
// Monthly Trend Chart
// ─────────────────────────────────────────────

interface MonthlyTrendData {
  month: string; // e.g. "Nis" (short month label)
  income: number;
  expense: number;
}

interface MonthlyTrendChartProps {
  data: MonthlyTrendData[];
}

const formatK = (value: number) => {
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k₺`;
  return `${value}₺`;
};

export function MonthlyTrendChart({ data }: MonthlyTrendChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center text-sm text-[var(--color-text-muted)]">
        Yeterli veri yok
      </div>
    );
  }

  return (
    <div>
      <div className="mb-3 flex items-center gap-4 text-xs text-[var(--color-text-muted)]">
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[var(--color-success)]" /> Gelir</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[var(--color-error)]" /> Gider</span>
      </div>
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} barCategoryGap="30%" barGap={4}>
        <defs>
          {/* Gider taralı: dolu sütun yalnız öne çıkan (gelir) */}
          <pattern id="gider-tarama" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="var(--color-error)" fillOpacity="0.12" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="var(--color-error)" strokeOpacity="0.7" strokeWidth="2" />
          </pattern>
        </defs>
        <CartesianGrid
          strokeDasharray="2 4"
          stroke="var(--color-border)"
          vertical={false}
        />
        <XAxis
          dataKey="month"
          tick={{ fontSize: 12, fill: 'var(--color-text-muted)' }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tickFormatter={formatK}
          tick={{ fontSize: 11, fill: 'var(--color-text-muted)' }}
          axisLine={false}
          tickLine={false}
          width={48}
        />
        <Tooltip
          formatter={
            ((value: unknown, name: unknown) => [
              `${Number(value).toLocaleString('tr-TR')}₺`,
              name === 'income' ? 'Gelir' : 'Gider',
            ]) as never
          }
          contentStyle={CHART_TOOLTIP}
          cursor={{ fill: 'var(--color-bg-tertiary)', opacity: 0.4 }}
        />
        <Bar
          dataKey="income"
          fill="var(--color-success)"
          radius={[7, 7, 0, 0]}
          maxBarSize={36}
        />
        <Bar
          dataKey="expense"
          fill="url(#gider-tarama)"
          radius={[7, 7, 0, 0]}
          maxBarSize={36}
        />
      </BarChart>
    </ResponsiveContainer>
    </div>
  );
}

// ─────────────────────────────────────────────
// Category Breakdown Donut
// ─────────────────────────────────────────────

const DONUT_COLORS = [
  'var(--color-accent)',
  'var(--color-info)',
  'var(--color-warning)',
  'var(--color-purple)',
  'color-mix(in srgb, var(--color-info) 55%, var(--color-text-muted))',
  'color-mix(in srgb, var(--color-error) 70%, var(--color-text-muted))',
  'var(--color-text-muted)',
];

interface CategoryData {
  name: string;
  value: number;
}

interface CategoryDonutProps {
  data: CategoryData[];
  total: number;
  label: string;
}

export function CategoryDonut({ data, total, label }: CategoryDonutProps) {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center text-sm text-[var(--color-text-muted)]">
        Veri yok
      </div>
    );
  }

  return (
    <div className="flex items-center gap-6">
      {/* Donut */}
      <div className="flex-shrink-0">
        <ResponsiveContainer width={140} height={140}>
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={42}
              outerRadius={65}
              paddingAngle={2}
              dataKey="value"
              strokeWidth={0}
            >
              {data.map((_, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={DONUT_COLORS[index % DONUT_COLORS.length]}
                />
              ))}
            </Pie>
            <Tooltip
              formatter={((value: unknown) => [`${Number(value).toLocaleString('tr-TR')}₺`, '']) as never}
              contentStyle={CHART_TOOLTIP}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>

      {/* Legend */}
      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-xs text-[var(--color-text-muted)]">{label}</p>
        {data.slice(0, 5).map((item, index) => {
          const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
          return (
            <div key={item.name} className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className="h-2 w-2 flex-shrink-0 rounded-full"
                  style={{ background: DONUT_COLORS[index % DONUT_COLORS.length] }}
                />
                <span className="truncate text-xs text-[var(--color-text-secondary)]">
                  {item.name}
                </span>
              </div>
              <span className="flex-shrink-0 text-xs font-medium text-[var(--color-text-primary)]">
                %{pct}
              </span>
            </div>
          );
        })}
        {data.length > 5 && (
          <p className="text-xs text-[var(--color-text-muted)]">+{data.length - 5} kategori daha</p>
        )}
      </div>
    </div>
  );
}
