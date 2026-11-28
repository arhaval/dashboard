/**
 * Günün notu (akşam ritüeli) — saf mantık. Client ve server ikisi de kullanır.
 *
 *   note    : Bugün ne yaptık?
 *   learned : Ne öğrendik / ne ters gitti?
 *   plan    : Yarın ne yapacağız?  → ertesi sabah ana ekranda "Plan"
 *
 * Yapılmayan plan maddesi kaybolmaz: tiklenene, görev verilene ya da
 * vazgeçilene kadar (en fazla 14 gün) her gün ana ekranda taşınır.
 *
 * Kayıt daily_reports satırında (rakamlarla aynı yerde). Burada yalnızca
 * dönüşümler var: plan metni ↔ maddeler, taşınan plan, seri, haftalık toplam.
 */

import type { DayMetrics } from '@/lib/daily-ops';
import { addDaysISO, weekStartOf } from '@/lib/utils/dates';

export interface PlanItem {
  text: string;
  done: boolean;
  /** "Vazgeç": artık gerekmiyor. Listeden çıkar, Günlük'te üstü çizili kalır. */
  dropped?: boolean;
}

/** Plan maddesinin durumu (tek kaynak — action, servis ve ekran bunu kullanır). */
export const PLAN_STATES = ['open', 'done', 'dropped'] as const;
export type PlanState = (typeof PLAN_STATES)[number];

export function applyPlanState(item: PlanItem, state: PlanState): PlanItem {
  return { text: item.text, done: state === 'done', ...(state === 'dropped' ? { dropped: true } : {}) };
}

export interface JournalDay {
  date: string;
  note: string | null;
  learned: string | null;
  plan: PlanItem[];
  metrics: DayMetrics | null;
}

export const JOURNAL_LIMITS = {
  note: 4000,
  learned: 2000,
  planItems: 10,
  planText: 200,
  /** Yapılmayan madde en fazla bu kadar gün ana ekranda taşınır. */
  carryDays: 14,
} as const;

/** Madde kimliği: büyük/küçük harf ve boşluk farkı aynı madde sayılır. */
export function planKey(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr-TR');
}

/**
 * Plan maddesinden açılan görevin kaynağı — aynı maddeye ikinci görev
 * açılmasın. Güne değil metne bağlı: madde günden güne taşınsa da aynı görev.
 */
export function planSourceKey(text: string): string {
  return `plan:${planKey(text).slice(0, 180)}`;
}

/** Veritabanından gelen jsonb'yi güvenle maddelere çevirir. */
export function parsePlan(raw: unknown): PlanItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x): x is { text: unknown; done?: unknown; dropped?: unknown } => Boolean(x) && typeof x === 'object' && 'text' in x)
    .map((x) => ({ text: String(x.text).trim(), done: x.done === true, ...(x.dropped === true ? { dropped: true } : {}) }))
    .filter((x) => x.text.length > 0);
}

/** Satır başı işaretlerini ("-", "•", "1.", "[ ]") atar. */
function cleanLine(line: string): string {
  return line.replace(/^\s*(?:[-*•]|\d+[.)]|\[[ xX]?\])\s*/, '').trim();
}

/**
 * Textarea'daki "her satır bir madde" metnini plana çevirir. Aynı maddenin
 * işareti (bitti / vazgeçildi) korunur; düzenleme yapılan planda
 * biten işler kaybolmasın.
 */
export function planFromText(text: string, previous: PlanItem[] = []): PlanItem[] {
  const prevByKey = new Map(previous.map((p) => [planKey(p.text), p]));
  const seen = new Set<string>();
  const items: PlanItem[] = [];
  for (const raw of text.split('\n')) {
    const line = cleanLine(raw).slice(0, JOURNAL_LIMITS.planText);
    const key = planKey(line);
    if (!line || seen.has(key)) continue;
    seen.add(key);
    const prev = prevByKey.get(key);
    items.push(prev ? { ...prev, text: line } : { text: line, done: false });
    if (items.length >= JOURNAL_LIMITS.planItems) break;
  }
  return items;
}

export function planToText(plan: PlanItem[]): string {
  return plan.map((p) => p.text).join('\n');
}

/** O gün için gerçekten bir şey yazılmış mı (rakamlar sayılmaz). */
export function isWritten(day: Pick<JournalDay, 'note' | 'learned' | 'plan'>): boolean {
  return Boolean(day.note?.trim() || day.learned?.trim() || day.plan.length);
}

export interface JournalStreak {
  /** Arka arkaya not yazılan gün sayısı (bugün yazılmadıysa dünden geriye). */
  streak: number;
  writtenToday: boolean;
  /** Dün yazılmadı — ama daha önce en az bir kez yazılmış (ilk gün dürtmeyelim). */
  missedYesterday: boolean;
}

export function journalStreak(writtenDates: string[], today: string): JournalStreak {
  const set = new Set(writtenDates);
  const writtenToday = set.has(today);
  const yesterday = addDaysISO(today, -1);
  let cursor = writtenToday ? today : yesterday;
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = addDaysISO(cursor, -1);
  }
  const everWrittenBefore = writtenDates.some((d) => d < yesterday);
  return { streak, writtenToday, missedYesterday: !set.has(yesterday) && everWrittenBefore };
}

/** "Bugün ne yaptık" taslağı — panelin bugün gördüğü kayıtlar, madde madde. */
export function didDraft(events: { who: string | null; text: string }[]): string {
  return events.map((e) => `- ${e.who ? `${e.who} ` : ''}${e.text}`).join('\n');
}

// ── Ana ekranın planı ───────────────────────────────────────────────────────

/** Ana ekrandaki plan satırı: aynı madde birkaç gün yazıldıysa tek satır. */
export interface BoardPlanItem {
  text: string;
  /** Maddenin açık durduğu bütün günler — işaretlenince hepsi güncellenir. */
  days: string[];
  /** İlk yazıldığı gün. */
  since: string;
  /** Dünün planında olup bitirilen (üstü çizili gösterilir). */
  done: boolean;
  /** Planlandığı günden beri kaç gün geçti (dünün planıysa 0). */
  waitingDays: number;
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/**
 * Son {carryDays} günün "yarın" maddelerinden hâlâ açık olanlar + dünün
 * bitirilenleri. Bir maddenin son hali geçerli: en son yazıldığı gün
 * tiklendiyse ya da vazgeçildiyse kapanmıştır.
 * Sıra: dünün planı önce (açıklar, sonra bitenler), eskiden kalanlar altta.
 */
export function boardPlan(days: Pick<JournalDay, 'date' | 'plan'>[], today: string): BoardPlanItem[] {
  const yesterday = addDaysISO(today, -1);
  const from = addDaysISO(today, -JOURNAL_LIMITS.carryDays);
  const byKey = new Map<string, { date: string; item: PlanItem }[]>();
  for (const d of days) {
    if (d.date >= today || d.date < from) continue;
    for (const item of d.plan) {
      const key = planKey(item.text);
      byKey.set(key, [...(byKey.get(key) ?? []), { date: d.date, item }]);
    }
  }

  const out: BoardPlanItem[] = [];
  for (const list of byKey.values()) {
    list.sort((a, b) => b.date.localeCompare(a.date));
    const latest = list[0];
    if (latest.item.dropped) continue;
    if (latest.item.done) {
      if (latest.date === yesterday) {
        out.push({ text: latest.item.text, days: [latest.date], since: latest.date, done: true, waitingDays: 0 });
      }
      continue;
    }
    const open = list.filter((e) => !e.item.done && !e.item.dropped);
    const since = open[open.length - 1].date;
    out.push({
      text: latest.item.text,
      days: open.map((e) => e.date),
      since,
      done: false,
      waitingDays: Math.max(0, daysBetween(since, today) - 1),
    });
  }
  return out.sort((a, b) => a.waitingDays - b.waitingDays || Number(a.done) - Number(b.done));
}

// ── Haftalar ────────────────────────────────────────────────────────────────

export interface WeekTotals {
  streams: number;
  maps: number;
  voice: number;
  edit: number;
  published: number;
  tasksDone: number;
  income: number;
  expense: number;
  /** Not yazılan gün sayısı. */
  written: number;
  /** Plan maddelerinden bitenler / toplam (vazgeçilenler sayılmaz). */
  planDone: number;
  planTotal: number;
}

export interface JournalWeek {
  weekStart: string;
  days: JournalDay[];
  totals: WeekTotals;
}

export const EMPTY_TOTALS: WeekTotals = {
  streams: 0, maps: 0, voice: 0, edit: 0, published: 0, tasksDone: 0, income: 0, expense: 0, written: 0, planDone: 0, planTotal: 0,
};

/** Günleri pazartesi başlayan haftalara ayırır (yeni hafta önce, günler yeniden eskiye). */
export function groupByWeek(days: JournalDay[]): JournalWeek[] {
  const map = new Map<string, JournalDay[]>();
  for (const d of [...days].sort((a, b) => b.date.localeCompare(a.date))) {
    const w = weekStartOf(d.date);
    map.set(w, [...(map.get(w) ?? []), d]);
  }
  return [...map.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([weekStart, list]) => ({
      weekStart,
      days: list,
      totals: list.reduce<WeekTotals>((t, d) => {
        const m = d.metrics;
        return {
          streams: t.streams + (m?.streams ?? 0),
          maps: t.maps + (m?.maps ?? 0),
          voice: t.voice + (m?.voice ?? 0),
          edit: t.edit + (m?.edit ?? 0),
          published: t.published + (m?.published ?? 0),
          tasksDone: t.tasksDone + (m?.tasksDone ?? 0),
          income: t.income + (m?.income ?? 0),
          expense: t.expense + (m?.expense ?? 0),
          written: t.written + (isWritten(d) ? 1 : 0),
          planDone: t.planDone + d.plan.filter((p) => p.done).length,
          planTotal: t.planTotal + d.plan.filter((p) => !p.dropped).length,
        };
      }, EMPTY_TOTALS),
    }));
}

/** Arama için günün bütün yazısı tek metin. */
export function journalText(d: JournalDay): string {
  return [d.note, d.learned, ...d.plan.map((p) => p.text)].filter(Boolean).join('\n');
}
