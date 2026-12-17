/**
 * Instagram haftalık görüntülenme hedefi ve günlük bildirim metni.
 *
 * Hedef: haftada 300 bin (taban) – 500 bin (üst) görüntülenme (kullanıcı kararı
 * 2026-12-17). Hafta Pazartesi–Pazar, Türkiye saati. Saf katman: sayıyı
 * `/api/cron/instagram-daily` getirir; testi `scripts/check-instagram-goal.ts`.
 */

export const IG_WEEKLY_VIEW_GOAL = { min: 300_000, stretch: 500_000 } as const;

const DAYS_IN_WEEK = 7;

export type PaceStatus = 'STRETCH' | 'ON_TRACK' | 'BEHIND';

export interface GoalPace {
  status: PaceStatus;
  /** Bugüne kadar tabana göre olması gereken. */
  expected: number;
  /** Tabana ulaşmak için kalan günlerde gereken günlük ortalama (0 = ulaşıldı). */
  perDayNeeded: number;
  remainingDays: number;
}

/**
 * Haftanın gidişi. `daysElapsed`: hafta içinde biten gün sayısı (1–7);
 * `weekViews`: o günlerin toplamı.
 */
export function goalPace(weekViews: number, daysElapsed: number): GoalPace {
  const days = Math.min(DAYS_IN_WEEK, Math.max(1, daysElapsed));
  const remainingDays = DAYS_IN_WEEK - days;
  const expected = Math.round((IG_WEEKLY_VIEW_GOAL.min * days) / DAYS_IN_WEEK);
  const stretchExpected = (IG_WEEKLY_VIEW_GOAL.stretch * days) / DAYS_IN_WEEK;
  const missing = Math.max(0, IG_WEEKLY_VIEW_GOAL.min - weekViews);
  return {
    status: weekViews >= stretchExpected ? 'STRETCH' : weekViews >= expected ? 'ON_TRACK' : 'BEHIND',
    expected,
    perDayNeeded: missing === 0 ? 0 : remainingDays === 0 ? missing : Math.ceil(missing / remainingDays),
    remainingDays,
  };
}

/** "52,3 bin", "1,2 milyon", "840". */
export function compactTR(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} milyon`;
  if (n >= 1_000) return `${(n / 1_000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} bin`;
  return n.toLocaleString('tr-TR');
}

export interface DayTotals { views: number; likes: number; comments: number }

/**
 * Sabah bildirimi. Dünün sayıları + haftanın hedefe göre durumu.
 * Hafta bittiyse (dün Pazar) haftanın sonucunu söyler.
 */
export function dailyDigest(day: DayTotals, weekViews: number, daysElapsed: number): { title: string; body: string } {
  const pace = goalPace(weekViews, daysElapsed);
  const title = `📸 Dün: ${compactTR(day.views)} görüntülenme`;
  const counts = `${day.likes.toLocaleString('tr-TR')} beğeni · ${day.comments.toLocaleString('tr-TR')} yorum.`;
  const week = `Hafta: ${compactTR(weekViews)} / ${compactTR(IG_WEEKLY_VIEW_GOAL.min)}`;

  let verdict: string;
  if (pace.remainingDays === 0) {
    verdict = weekViews >= IG_WEEKLY_VIEW_GOAL.stretch
      ? 'Hafta bitti: üst hedef (500 bin) aşıldı.'
      : weekViews >= IG_WEEKLY_VIEW_GOAL.min
        ? 'Hafta bitti: hedef tuttu.'
        : `Hafta bitti: hedefin ${compactTR(IG_WEEKLY_VIEW_GOAL.min - weekViews)} altında kalındı.`;
  } else if (pace.perDayNeeded === 0) {
    verdict = 'Taban hedef şimdiden aşıldı; sıradaki 500 bin.';
  } else {
    const lead = pace.status === 'BEHIND' ? 'Hedefin gerisindeyiz' : pace.status === 'STRETCH' ? 'Üst hedefe gidiyoruz' : 'Hedef yolunda';
    verdict = `${lead}; kalan ${pace.remainingDays} günde günde ${compactTR(pace.perDayNeeded)} gerekiyor.`;
  }
  return { title, body: `${counts} ${week} (${daysElapsed}. gün). ${verdict}` };
}
