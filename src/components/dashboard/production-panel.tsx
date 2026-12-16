import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Panel, PanelHeader } from '@/components/ui/panel';
import { Metric, MetricRow } from '@/components/ui/metric';
import { ContentAreaChart } from '@/components/charts/content-charts';

export interface ProductionPoint {
  month: string;
  label: string;
  voice: number;
  edit: number;
  total: number;
}

export interface ProductionStats {
  thisMonth: { voice: number; edit: number; total: number };
  lastMonth: { voice: number; edit: number; total: number };
  /** Geçen aya göre yüzde değişim. */
  change: number;
}

/**
 * Geçen aya göre değişim cümlesi.
 *
 * Yüzde tek başına yanıltıcı: geçen ay 0'sa "+%100" yazmak anlamsız, iki ay da
 * 0'sa karşılaştırılacak bir şey yok. Üç durumu ayrı ayrı söylüyoruz.
 */
export function changeHint(thisMonth: number, lastMonth: number, change: number): string {
  if (lastMonth === 0 && thisMonth === 0) return 'henüz içerik yok';
  if (lastMonth === 0) return 'geçen ay hiç yoktu';
  const sign = change > 0 ? '+' : '';
  return `geçen ay ${lastMonth} · ${sign}${change}%`;
}

/** Düşüş kırmızı, artış ve yatay nötr — renk yalnızca dikkat gerektiğinde. */
function changeTone(lastMonth: number, change: number): 'neutral' | 'error' {
  return lastMonth > 0 && change < 0 ? 'error' : 'neutral';
}

/**
 * Üretim paneli — aylık çıktı ve altı aylık seyir.
 *
 * Bu veri ana sayfaya zaten geliyordu (`contentStats`, `contentTrend`) ama
 * hiçbir yerde çizilmiyordu: sayfa sekiz prop çekip hiçbirini göstermiyordu.
 * "Panel yazı ve tablodan ibaret" hissinin asıl sebebi buydu — veri vardı,
 * görselleştirme yoktu.
 *
 * Düzen bilinçli: önce okunacak sayılar, sonra o sayıların nereden geldiğini
 * gösteren eğri. Para burada tekrarlanmıyor; o "Bugün" panosunda duruyor.
 */
export function ProductionPanel({
  stats,
  trend,
  monthName,
  activeMembers,
}: {
  stats: ProductionStats;
  trend: ProductionPoint[];
  monthName: string;
  /** İçerik üreten aktif ekip üyesi sayısı. */
  activeMembers: number;
}) {
  const { thisMonth, lastMonth, change } = stats;

  return (
    <Panel>
      <PanelHeader
        title="Üretim"
        hint={`${monthName} ayı çıktısı ve son 6 ayın seyri`}
        actions={
          <Link
            href="/icerik-performansi"
            className="flex items-center gap-1 text-xs text-[var(--color-text-primary)] hover:underline"
          >
            İçerik performansı
            <ArrowRight className="h-3 w-3" />
          </Link>
        }
            />

      <MetricRow inset>
        <Metric
          label="Toplam içerik"
          value={String(thisMonth.total)}
          hint={changeHint(thisMonth.total, lastMonth.total, change)}
          tone={changeTone(lastMonth.total, change)}
        />
        <Metric
          label="Seslendirme"
          value={String(thisMonth.voice)}
          hint={`geçen ay ${lastMonth.voice}`}
        />
        <Metric
          label="Kurgu"
          value={String(thisMonth.edit)}
          hint={`geçen ay ${lastMonth.edit}`}
        />
        <Metric
          label="Üreten kişi"
          value={String(activeMembers)}
          hint="aktif ekip üyesi"
        />
      </MetricRow>

      <div className="px-2 pb-2 pt-4">
        <ContentAreaChart data={trend} />
      </div>
    </Panel>
  );
}
