/**
 * Weekly Schedule — Client-safe constants & helpers
 * Bu dosya hem server hem client'ta kullanılabilir (Supabase import yok)
 */

export type WeekActivity =
  | 'STREAM'
  | 'YOUTUBE_VIDEO'
  | 'YOUTUBE_SHORTS'
  | 'INSTAGRAM_REELS'
  | 'INSTAGRAM_POST'
  | 'TWEET'
  | 'REST';

export interface DaySchedule {
  id: string;
  day_of_week: number;
  activities: WeekActivity[];
  notes: string | null;
}

export const ACTIVITY_LABELS: Record<WeekActivity, string> = {
  STREAM: 'Yayın',
  YOUTUBE_VIDEO: 'YouTube Video',
  YOUTUBE_SHORTS: 'YouTube Shorts',
  INSTAGRAM_REELS: 'Instagram Reels',
  INSTAGRAM_POST: 'Instagram Gönderi',
  TWEET: 'Twitter/X',
  REST: 'Dinlenme',
};

export const ACTIVITY_COLORS: Record<WeekActivity, string> = {
  STREAM: 'bg-[var(--color-accent-muted)] text-[var(--color-accent)] border-[var(--color-accent)]/20',
  YOUTUBE_VIDEO: 'bg-[var(--color-error-muted)] text-[var(--color-error)] border-transparent',
  YOUTUBE_SHORTS: 'bg-[var(--color-error-muted)] text-[var(--color-error)] border-transparent',
  INSTAGRAM_REELS: 'bg-[var(--color-purple-muted)] text-[var(--color-purple)] border-transparent',
  INSTAGRAM_POST: 'bg-[var(--color-purple-muted)] text-[var(--color-purple)] border-transparent',
  TWEET: 'bg-[var(--color-info-muted)] text-[var(--color-info)] border-transparent',
  REST: 'bg-[var(--color-bg-tertiary)] text-[var(--color-text-muted)] border-[var(--color-border)]',
};

export const DAY_LABELS = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
export const DAY_SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

export const ALL_ACTIVITIES: WeekActivity[] = [
  'STREAM',
  'YOUTUBE_VIDEO',
  'YOUTUBE_SHORTS',
  'INSTAGRAM_REELS',
  'INSTAGRAM_POST',
  'TWEET',
  'REST',
];

export function formatScheduleForSharing(schedule: DaySchedule[]): string {
  const lines = ['📅 HAFTALIK İÇERİK TAKVİMİ\n'];
  for (const day of schedule) {
    const label = DAY_LABELS[day.day_of_week - 1];
    if (day.activities.length === 0) {
      lines.push(`${label.padEnd(12)} → —`);
    } else {
      const acts = day.activities.map((a) => ACTIVITY_LABELS[a]).join(' + ');
      lines.push(`${label.padEnd(12)} → ${acts}`);
    }
    if (day.notes) lines.push(`${''.padEnd(15)}📝 ${day.notes}`);
  }
  return lines.join('\n');
}
