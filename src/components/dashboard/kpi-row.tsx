import { cn } from '@/lib/utils';
import { KpiCard } from '@/components/ui/kpi-card';
import { pctChange } from '@/components/ui/trend';
import { shortTL } from '@/components/dashboard/widgets';

export interface MonthPoint {
  month: string;
  label: string;
}

export interface FinancePoint extends MonthPoint {
  income: number;
  expense: number;
  net: number;
}

export interface ContentPoint extends MonthPoint {
  voice: number;
  edit: number;
  total: number;
}

/** Serinin son ayı ve bir önceki aya göre yüzde değişimi. */
function sonAy(seri: number[]): { deger: number; degisim: number | null } {
  const deger = seri[seri.length - 1] ?? 0;
  return { deger, degisim: seri.length > 1 ? pctChange(deger, seri[seri.length - 2]) : null };
}

const KIYAS = 'geçen aya göre';

/**
 * Ana sayfanın rakam şeridi: solda ayın hedefi (geniş, ışıklı kart), yanında
 * dört sayı. Gider kartında `goodWhen="down"`: giderin artması yeşil görünmemeli.
 */
export function KpiRow({ content, finance, goals }: {
  content: ContentPoint[];
  finance: FinancePoint[];
  /** Ayın büyüme hedefleri: kaçı yolunda. Hedef girilmediyse kart çizilmez. */
  goals?: { onTrack: number; total: number; monthName: string };
}) {
  const icerik = sonAy(content.map((p) => p.total));
  const gelir = sonAy(finance.map((p) => p.income));
  const gider = sonAy(finance.map((p) => p.expense));
  const net = sonAy(finance.map((p) => p.net));
  const hedef = goals && goals.total > 0 ? Math.round((goals.onTrack / goals.total) * 100) : null;

  return (
    <div className={cn('grid grid-cols-2 gap-2', hedef === null ? 'xl:grid-cols-4' : 'xl:grid-cols-[1.7fr_repeat(4,minmax(0,1fr))]')}>
      {goals && hedef !== null && (
        <KpiCard className="max-xl:col-span-2" href="/social"
          label={`${goals.monthName} hedefleri`} info="Ay için konan büyüme hedeflerinden kaçı tuttu ya da temposunda gidiyor"
          value={`${goals.onTrack}/${goals.total}`} hint="hedef yolunda"
          featured={{ pct: hedef, label: hedef < 40 ? 'Geride' : hedef < 75 ? 'Orta' : 'İyi' }} />
      )}
      <KpiCard label="Aylık içerik" info="Bu ay girilen seslendirme ve kurgu sayısı" href="/icerik-performansi"
        value={String(icerik.deger)} change={icerik.degisim} hint={KIYAS} />
      <KpiCard label="Gelir" info="Bu ay deftere girilen gelirlerin toplamı" href="/finance"
        value={shortTL(gelir.deger)} change={gelir.degisim} hint={KIYAS} />
      <KpiCard label="Gider" info="Bu ay deftere girilen giderlerin toplamı" href="/finance"
        value={shortTL(gider.deger)} change={gider.degisim} hint={KIYAS} goodWhen="down" />
      <KpiCard label="Net" info="Bu ayın geliri eksi gideri" href="/finance"
        value={shortTL(net.deger)} change={net.degisim} hint={KIYAS} />
    </div>
  );
}
