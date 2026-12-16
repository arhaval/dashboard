/**
 * Ödenecek işler — saf kurallar (sunucu ve istemci aynı yerden okur).
 *
 * Yönetici bir kişinin işlerini topluca onaylar, isterse aynı anda öder.
 * Para kuralları burada: kendi işini ödeyemez, başkasının işi karışamaz,
 * ücretsiz iş onaylanamaz, zaten bir ödemeye bağlı iş ikinci kez ödenemez.
 */

import type { WorkItem } from '@/types';

/** Bir seferde en çok bu kadar iş (form ve sunucu aynı sınırı kullanır). */
export const MAX_SETTLE_ITEMS = 200;

export interface PayableGroup {
  userId: string;
  name: string;
  items: WorkItem[];
  /** Ücreti belli işlerin toplamı. */
  total: number;
  unpriced: number;
}

export const hasPrice = (cost: number | null | undefined): cost is number => Number(cost ?? 0) > 0;

/** Ödenmemiş ve ödemeye bağlanmamış işler, kişi kişi; alacağı çok olan önce. */
export function groupPayables(items: WorkItem[], opts: { adminId: string; linkedIds: ReadonlySet<string> }): PayableGroup[] {
  const groups = new Map<string, PayableGroup>();
  for (const item of items) {
    if (item.status === 'PAID' || item.user_id === opts.adminId || opts.linkedIds.has(item.id)) continue;
    const g = groups.get(item.user_id)
      ?? { userId: item.user_id, name: item.user?.full_name ?? '—', items: [], total: 0, unpriced: 0 };
    g.items.push(item);
    if (hasPrice(item.cost)) g.total += Number(item.cost);
    else g.unpriced += 1;
    groups.set(item.user_id, g);
  }
  for (const g of groups.values()) g.items.sort((a, b) => a.work_date.localeCompare(b.work_date));
  return [...groups.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'tr'));
}

export interface SettleLine { id: string; cost: number }

export interface SettlePlan {
  /** Taslaktan onaylıya geçecekler (yeni ücretiyle). */
  approve: SettleLine[];
  ids: string[];
  total: number;
}

const kurus = (n: number) => Math.round(n * 100) / 100;

/**
 * Seçimi veritabanındaki güncel kayıtla karşılaştırır. Tek bir satır bile
 * kurala uymuyorsa hiçbiri işlenmez: yarım ödeme, yanlış ödemeden zor bulunur.
 */
export function planSettlement(
  items: WorkItem[],
  lines: SettleLine[],
  opts: { adminId: string; userId: string; linkedIds: ReadonlySet<string> }
): { plan: SettlePlan } | { error: string } {
  if (opts.userId === opts.adminId) return { error: 'Kendi işini onaylayamaz ve ödeyemezsin.' };
  if (lines.length === 0) return { error: 'En az bir iş seç.' };
  if (new Set(lines.map((l) => l.id)).size !== lines.length) return { error: 'Aynı iş iki kez seçilmiş.' };

  const byId = new Map(items.map((i) => [i.id, i]));
  const plan: SettlePlan = { approve: [], ids: [], total: 0 };
  for (const line of lines) {
    const item = byId.get(line.id);
    if (!item || item.user_id !== opts.userId) return { error: 'Seçili işlerden biri bulunamadı. Sayfayı yenile.' };
    if (item.status === 'PAID' || opts.linkedIds.has(item.id)) {
      return { error: 'Seçili işlerden biri zaten ödendi ya da bir ödemeye bağlı. Sayfayı yenile.' };
    }
    if (item.status === 'DRAFT') {
      if (!hasPrice(line.cost)) return { error: 'Ücreti olmayan iş onaylanamaz.' };
      plan.approve.push({ id: item.id, cost: kurus(line.cost) });
      plan.total += kurus(line.cost);
    } else {
      // Onaylı işin ücreti kilitli; ekrandaki tutar farklıysa kayıt değişmiştir.
      if (kurus(Number(item.cost ?? 0)) !== kurus(line.cost)) {
        return { error: 'Onaylı bir işin ücreti değişmiş. Sayfayı yenile.' };
      }
      plan.total += kurus(line.cost);
    }
    plan.ids.push(item.id);
  }
  plan.total = kurus(plan.total);
  return { plan };
}
