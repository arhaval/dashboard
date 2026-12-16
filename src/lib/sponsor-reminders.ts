/**
 * Sponsor taksiti hatırlatma takvimi — saf kural.
 *
 * Her gün çalan bildirim bir haftada görünmez olur. O yüzden taksit başına:
 * vadeden 3 gün önce, vade günü ve ertesi gün birer kez; sonra ödenene kadar
 * yalnız pazartesileri.
 */

import { addDaysISO } from './utils/dates';

export interface InstallmentRow {
  sponsor: string;
  label: string;
  amount: number;
  due_date: string;
}

const DAYS_BEFORE = 3;

export function remindersDueOn(rows: InstallmentRow[], today: string): InstallmentRow[] {
  const [y, m, d] = today.split('-').map(Number);
  const isMonday = new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 1;
  const days = new Set([addDaysISO(today, DAYS_BEFORE), today, addDaysISO(today, -1)]);
  return rows.filter((r) => days.has(r.due_date) || (isMonday && r.due_date < today));
}

const tl = (n: number) => `₺${Math.round(n).toLocaleString('tr-TR')}`;

/** Tek bildirim: kaç taksit, toplam, kimden. */
export function reminderText(rows: InstallmentRow[], today: string): { title: string; body: string } {
  const late = rows.filter((r) => r.due_date < today);
  const total = tl(rows.reduce((s, r) => s + r.amount, 0));
  const names = [...new Set(rows.map((r) => r.sponsor))].join(', ');
  if (late.length === rows.length) return { title: `⏰ ${late.length} sponsor taksiti gecikti`, body: `${total} · ${names}` };
  if (late.length > 0) return { title: `⏰ ${rows.length} sponsor taksiti (${late.length} gecikti)`, body: `${total} · ${names}` };
  const when = rows.every((r) => r.due_date === today) ? 'bugün' : 'yaklaşıyor';
  return { title: `💼 ${rows.length} sponsor taksiti ${when}`, body: `${total} · ${names}` };
}
