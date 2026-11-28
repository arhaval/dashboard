/**
 * Türkiye saatine göre tarih yardımcıları — tek kaynak.
 *
 * `new Date().toISOString()` UTC verir; Vercel sunucuları da UTC'de çalışır.
 * Türkiye UTC+3 olduğu için 00:00–03:00 arasında "bugün" bir önceki gün
 * görünür (ör. gece maçından sonra girilen yayın dünün tarihine düşer).
 * Kullanıcıya görünen/varsayılan "bugün" ve "bu ay" buradan alınır.
 */

export const APP_TIME_ZONE = 'Europe/Istanbul';

const ymd = new Intl.DateTimeFormat('en-CA', {
  timeZone: APP_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** YYYY-MM-DD, Türkiye saatine göre. */
export function todayTR(now: Date = new Date()): string {
  return ymd.format(now);
}

/** YYYY-MM, Türkiye saatine göre. */
export function currentMonthTR(now: Date = new Date()): string {
  return todayTR(now).slice(0, 7);
}

/** Türkiye saatine göre bugünden `days` gün önce (YYYY-MM-DD). */
export function daysAgoTR(days: number, now: Date = new Date()): string {
  const [y, m, d] = todayTR(now).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d - days));
  return dt.toISOString().slice(0, 10);
}

/** YYYY-MM-DD gününe `days` gün ekler (takvim hesabı, saat dilimi yok). */
export function addDaysISO(day: string, days: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Türkiye'de sabit UTC+3 (2016'dan beri yaz saati yok). */
const TR_OFFSET_HOURS = 3;

/**
 * Bir Türkiye gününün UTC aralığı: [start, end). `created_at` gibi
 * timestamptz alanlarını "o gün" diye süzmek için.
 */
export function trDayRangeUTC(day: string): { start: string; end: string } {
  const [y, m, d] = day.split('-').map(Number);
  const start = new Date(Date.UTC(y, m - 1, d, -TR_OFFSET_HOURS));
  const end = new Date(Date.UTC(y, m - 1, d + 1, -TR_OFFSET_HOURS));
  return { start: start.toISOString(), end: end.toISOString() };
}

/** Bir timestamptz değerinin Türkiye günü (YYYY-MM-DD). */
export function trDayOf(timestamp: string): string {
  return todayTR(new Date(timestamp));
}

/** Günün içinde bulunduğu haftanın pazartesisi (YYYY-MM-DD). */
export function weekStartOf(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = pazar
  return addDaysISO(day, -((dow + 6) % 7));
}
