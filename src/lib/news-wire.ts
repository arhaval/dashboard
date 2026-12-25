/**
 * Haber masasının ekran kuralları: başlığı temizleme, güven düzeyi, gün
 * grupları ve tweet uzunluğu. Saf katman; testi `scripts/check-news-wire.ts`.
 */

import { confidenceTone } from '@/lib/news-draft';
import { APP_TIME_ZONE, addDaysISO, trDayOf } from '@/lib/utils/dates';

// ── Başlık ──────────────────────────────────────────────────────────────────

export interface Headline {
  text: string;
  /** Rakip hesap haberi bizden önce paylaşmış. */
  rivalFirst: boolean;
}

/**
 * Grok başlığa işaret gömüyor: "[RAKİP ÖNDE] …", "SÖYLENTİ: …". Güven zaten
 * renkle gösteriliyor; başlıkta haberin kendisi kalsın.
 */
export function parseHeadline(title: string): Headline {
  const rivalFirst = /^\s*\[RAK[İI]P ÖNDE\]/i.test(title);
  const text = title
    .replace(/^\s*\[[^\]]{1,24}\]\s*/, '')
    .replace(/^\s*(SÖYLENTİ|RESMİ|DOĞRULANDI)\s*:\s*/, '')
    .trim();
  return { text: text || title.trim(), rivalFirst };
}

// ── Güven ───────────────────────────────────────────────────────────────────

export interface Confidence {
  label: string;
  tone: 'success' | 'warning' | 'neutral';
  /** Grok'un parantez içinde verdiği açıklama; rozete sığmaz, haberde okunur. */
  detail: string | null;
}

const LABELS: [prefix: string, label: string][] = [
  ['RESM', 'Resmî'],
  ['DOĞRULANDI', 'Doğrulandı'],
  ['DOĞRULANMADI', 'Doğrulanmadı'],
  ['SÖYLENTİ', 'Söylenti'],
];

/** "DOĞRULANDI (HLTV sayfasından…)" → kısa ad + açıklama. */
export function parseConfidence(value: string | null): Confidence | null {
  if (!value?.trim()) return null;
  const [, head, rest] = value.trim().match(/^([^\s(—–:,.-]+)\s*([\s\S]*)$/) ?? [null, value.trim(), ''];
  const upper = head.toLocaleUpperCase('tr');
  const label = LABELS.find(([p]) => upper.startsWith(p))?.[1];
  const detail = rest.replace(/^[\s(—–:,.-]+/, '').replace(/\)\s*$/, '').trim() || null;
  // Tanınmayan değer kaybolmaz: olduğu gibi açıklamaya düşer.
  if (!label) return { label: 'Belirsiz', tone: 'neutral', detail: value.trim() };
  return { label, tone: confidenceTone(value), detail };
}

// ── Zaman ───────────────────────────────────────────────────────────────────

const clockFormat = new Intl.DateTimeFormat('tr-TR', {
  timeZone: APP_TIME_ZONE, hour: '2-digit', minute: '2-digit', hour12: false,
});

/** Masanın gün sınırları: bugünün ve dünün başlangıç anı (Türkiye). */
export function deskDays(today: string): { from: string; yesterday: string } {
  const startOf = (day: string) => new Date(`${day}T00:00:00+03:00`).toISOString();
  return { from: startOf(today), yesterday: startOf(addDaysISO(today, -1)) };
}

/** Türkiye saatiyle "23:15". */
export function clockTR(iso: string): string {
  return clockFormat.format(new Date(iso));
}

/** "Bugün", "Dün" ya da "20 Aralık Pazar". */
export function dayLabel(day: string, today: string): string {
  if (day === today) return 'Bugün';
  if (day === addDaysISO(today, -1)) return 'Dün';
  return new Intl.DateTimeFormat('tr-TR', { timeZone: 'UTC', day: 'numeric', month: 'long', weekday: 'long' })
    .format(new Date(`${day}T12:00:00Z`));
}

/** Haberle tweet arası: "36 dk sonra", "2 sa önce". */
export function gapLabel(newsAt: string, tweetAt: string): string {
  const minutes = Math.round((Date.parse(tweetAt) - Date.parse(newsAt)) / 60_000);
  const abs = Math.abs(minutes);
  if (abs < 1) return 'aynı anda';
  const size = abs < 60 ? `${abs} dk` : abs < 48 * 60 ? `${Math.round(abs / 60)} sa` : `${Math.round(abs / 1440)} gün`;
  return `${size} ${minutes > 0 ? 'sonra' : 'önce'}`;
}

/** Haberleri Türkiye gününe göre, geliş sırasını bozmadan gruplar. */
export function groupByDay<T extends { createdAt: string }>(items: T[]): { day: string; items: T[] }[] {
  const groups: { day: string; items: T[] }[] = [];
  for (const item of items) {
    const day = trDayOf(item.createdAt);
    const last = groups[groups.length - 1];
    if (last?.day === day) last.items.push(item);
    else groups.push({ day, items: [item] });
  }
  return groups;
}

// ── Tweet ───────────────────────────────────────────────────────────────────

/** X'te Premium'suz gönderinin sınırı. */
export const TWEET_LIMIT = 280;
/** X her bağlantıyı t.co'ya çevirir ve bu kadar sayar. */
const LINK_LENGTH = 23;

/** X'in tek saydığı karakter aralıkları; gerisi (emoji gibi) iki sayılır. */
const isSingle = (c: number) =>
  c <= 4351 || (c >= 8192 && c <= 8205) || (c >= 8208 && c <= 8223) || (c >= 8242 && c <= 8247);

/** Tweet'in X'in saydığı uzunluğu. */
export function tweetLength(text: string): number {
  const links = text.match(/https?:\/\/\S+/g) ?? [];
  const plain = text.replace(/https?:\/\/\S+/g, '').normalize('NFC');
  let total = links.length * LINK_LENGTH;
  for (const ch of plain) total += isSingle(ch.codePointAt(0) as number) ? 1 : 2;
  return total;
}

/** X'in gönderi penceresini metin yazılmış olarak açan adres. Kendisi paylaşmaz. */
export function composeUrl(text: string): string {
  return `https://x.com/intent/post?text=${encodeURIComponent(text)}`;
}

/** Medyalı tweet'in sonundaki t.co adresi görselin kendisidir, metin değil. */
export function withoutMediaLink(text: string, hasMedia: boolean): string {
  return hasMedia ? text.replace(/\s*https:\/\/t\.co\/\w+\s*$/, '') : text;
}
