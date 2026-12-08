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

/** Serinin son iki ayı: değişim bundan hesaplanır. */
function sonIki(seri: number[]): { son: number; onceki: number | null } {
  if (seri.length === 0) return { son: 0, onceki: null };
  return {
    son: seri[seri.length - 1],
    onceki: seri.length > 1 ? seri[seri.length - 2] : null,
  };
}

function degisim(seri: number[]): number | null {
  const { son, onceki } = sonIki(seri);
  return onceki === null ? null : pctChange(son, onceki);
}

/**
 * Ana sayfanın rakam şeridi.
 *
 * Dört sayının her biri üç şeyi birden söylüyor: değer, geçen aya göre
 * değişim, altı aylık seyir. Panelde bugüne kadar yalnızca değer vardı —
 * ekranda "12" yazıyordu ama bunun iyi mi kötü mü olduğu hiçbir yerde
 * yazmıyordu.
 *
 * Gider kartında `goodWhen="down"`: giderin artması yeşil görünmemeli.
 */
export function KpiRow({
  content,
  finance,
}: {
  content: ContentPoint[];
  finance: FinancePoint[];
}) {
  const icerikSerisi = content.map((p) => p.total);
  const gelirSerisi = finance.map((p) => p.income);
  const giderSerisi = finance.map((p) => p.expense);
  const netSerisi = finance.map((p) => p.net);

  const sonAy = content[content.length - 1]?.label ?? '';
  const oncekiIcerik = sonIki(icerikSerisi).onceki;

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <KpiCard
        id="icerik"
        label="Aylık içerik"
        value={String(sonIki(icerikSerisi).son)}
        change={degisim(icerikSerisi)}
        series={icerikSerisi}
        hint={oncekiIcerik === null ? sonAy : `geçen ay ${oncekiIcerik}`}
        href="/icerik-performansi"
      />
      <KpiCard
        id="gelir"
        label="Gelir"
        value={shortTL(sonIki(gelirSerisi).son)}
        change={degisim(gelirSerisi)}
        series={gelirSerisi}
        hint="bu ay"
        href="/finance"
      />
      <KpiCard
        id="gider"
        label="Gider"
        value={shortTL(sonIki(giderSerisi).son)}
        change={degisim(giderSerisi)}
        series={giderSerisi}
        hint="bu ay"
        goodWhen="down"
        href="/finance"
      />
      <KpiCard
        id="net"
        label="Net"
        value={shortTL(sonIki(netSerisi).son)}
        change={degisim(netSerisi)}
        series={netSerisi}
        hint="gelir − gider"
        href="/finance"
      />
    </div>
  );
}
