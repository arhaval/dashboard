// İçerik kartı tipleri, platformlar ve yayın kaydı. Client/server ikisi de import
// edebilir (next/headers yok). Aşama, seçenek ve taşıma kuralları: src/lib/content-board.ts.

import type { ContentKind, ContentStage, Priority, ShootType, Timeliness, VoiceStatus } from '@/lib/content-board';

export type ContentPlatform = 'YOUTUBE' | 'INSTAGRAM' | 'TIKTOK' | 'TWITCH' | 'X';
/** Eski durum alanı; veritabanı `stage`'den eşler. Yeni kod `stage` okur/yazar. */
export type ContentStatus   = 'HAZIRLANIYOR' | 'HAZIR' | 'YAYINLANDI';

export interface MediaLink { label: string; url: string }

/** Kartın elle düzenlenen alanları (metin hariç: o sürümlüdür, saveText ile yazılır). */
export interface ContentFields {
  title: string;
  content_type: string | null;
  /** İçerik türü kodu (content-board KIND_OPTIONS). */
  category: ContentKind | null;
  shoot_type: ShootType | null;
  timeliness: Timeliness | null;
  priority: Priority;
  shoot_date: string | null;
  planned_date: string | null;
  owner_id: string | null;
  voiced_by: string | null;
  edited_by: string | null;
  voice_status: VoiceStatus;
  description: string | null;
  notes: string | null;
  edit_notes: string | null;
  voice_url: string | null;
  video_url: string | null;
  media_links: MediaLink[];
}

export interface ContentQueueItem extends ContentFields {
  id: string;
  content_no: number;
  stage: ContentStage;
  stage_changed_at: string;
  status: ContentStatus;
  platforms: ContentPlatform[];
  content_text: string | null;
  text_version: number;
  text_updated_at: string | null;
  text_updated_by: string | null;
  published_date: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

/** Pano ve listedeki hafif kart: metnin kendisi gitmez, yalnızca kelime sayısı. */
export interface BoardCard extends Omit<ContentQueueItem, 'content_text' | 'description' | 'notes' | 'edit_notes' | 'media_links'> {
  words: number;
  has_body: boolean;
}

export interface TextVersion {
  id: string;
  version: number;
  content_text: string;
  saved_by: string | null;
  created_at: string;
}

export interface Person { id: string; name: string; role: string }

export const PLATFORM_LABELS: Record<ContentPlatform, string> = {
  YOUTUBE:   'YouTube',
  INSTAGRAM: 'Instagram',
  TIKTOK:    'TikTok',
  TWITCH:    'Twitch',
  X:         'X (Twitter)',
};

/**
 * Where a card can be published. `auto` platforms have an API integration, so
 * their metrics are resolved live and must not be typed in by hand.
 */
export const PUBLISH_PLATFORMS: { value: ContentPlatform; label: string; auto: boolean }[] = [
  { value: 'YOUTUBE',   label: 'YouTube',   auto: true  },
  { value: 'INSTAGRAM', label: 'Instagram', auto: true  },
  { value: 'TIKTOK',    label: 'TikTok',    auto: false },
  { value: 'X',         label: 'X (Twitter)', auto: false },
  { value: 'TWITCH',    label: 'Twitch',    auto: false },
];

/**
 * One platform a card was published to.
 *
 * Everything below `comments` is optional: those columns arrive with the
 * publication-impact migration, and the fields stay undefined for API platforms
 * (YouTube / Instagram), whose numbers are resolved live.
 */
export interface PublicationInput {
  platform: ContentPlatform;
  url: string | null;
  external_id: string | null;
  /** Only for platforms without an API integration (TikTok / X / Twitch). */
  views: number | null;
  likes: number | null;
  comments: number | null;
  /**
   * X: gösterim sayısı. A view is NOT an impression — kept apart so the two
   * never get summed into the same total.
   */
  impressions?: number | null;
  shares?: number | null;
  saves?: number | null;
  followers_gained?: number | null;
  /**
   * Yayın ANI — tarih + saat, ISO/UTC olarak saklanır (TIMESTAMPTZ).
   * Ölçüm noktaları (24 saat / 7 gün / 30 gün) buna göre hesaplandığı için saat
   * önemlidir. Boşsa kartın published_date'ine düşer.
   */
  published_at?: string | null;
  /** Platform-specific title, when it differs from the card title. */
  title?: string | null;
}

/**
 * Veritabanı satırı → PublicationInput.
 *
 * Alan listesi bilerek TİPİN HEMEN YANINDA: bu eşleme sayfa içinde elle
 * yazıldığında yeni eklenen metrikler (paylaşım, kaydetme, takipçi, yayın anı)
 * sessizce düşüyordu — modal onları boş gösteriyor, sonraki kayıt da boş
 * yazıp veriyi siliyordu. Tek yerden geçince yeni bir alan eklemek yeterli.
 */
export function toPublicationInput(row: Record<string, unknown>): PublicationInput {
  const num = (v: unknown): number | null => (v == null || v === '' ? null : Number(v));
  const str = (v: unknown): string | null => (v == null ? null : String(v));
  return {
    platform: row.platform as ContentPlatform,
    url: str(row.url),
    external_id: str(row.external_id),
    views: num(row.views),
    likes: num(row.likes),
    comments: num(row.comments),
    impressions: num(row.impressions),
    shares: num(row.shares),
    saves: num(row.saves),
    followers_gained: num(row.followers_gained),
    published_at: str(row.published_at),
    title: str(row.title),
  };
}

/** Elle girilen platformların metrik alanları — tek kaynak, modal bunu kullanır. */
export const MANUAL_METRIC_FIELDS = [
  { key: 'views',            label: 'İzlenme',  hint: 'Gerçek video izlenmesi' },
  { key: 'impressions',      label: 'Gösterim', hint: 'X impressions — izlenme ile toplanmaz' },
  { key: 'likes',            label: 'Beğeni',   hint: null },
  { key: 'comments',         label: 'Yorum',    hint: null },
  { key: 'shares',           label: 'Paylaşım', hint: 'Paylaşım / repost' },
  { key: 'saves',            label: 'Kaydetme', hint: 'Kaydetme / bookmark' },
  { key: 'followers_gained', label: 'Takipçi',  hint: 'Bu içerikten gelen takipçi' },
] as const;

export type ManualMetricField = (typeof MANUAL_METRIC_FIELDS)[number]['key'];

// ── Yayın anı ⇄ <input type="datetime-local"> dönüşümü ──────────────────────
// Tarayıcı yerel saat verir/bekler, veritabanı UTC saklar. Dönüşüm tek yerde
// olsun ki bir tarafta saat kayması olmasın.

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** Saklanan ISO anı → datetime-local girdisinin beklediği yerel "YYYY-MM-DDTHH:mm". */
export function toLocalDateTimeInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/**
 * datetime-local değeri → saklanacak ISO an.
 * Değer yerel saat olarak yorumlanır (Date yapıcısının zonesuz string davranışı),
 * böylece "01.08.2026 21:00" girişi gerçekten 21:00'i işaret eder.
 */
export function fromLocalDateTimeInput(local: string): string | null {
  const s = local.trim();
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Instagram permalinks are /p/{shortcode}/ or /reel/{shortcode}/. */
export function extractInstagramShortcode(input: string): string | null {
  const m = input.trim().match(/instagram\.com\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/);
  return m ? m[1] : null;
}

// ── Takip: is ne kadar bekliyor, gecikti mi ─────────────────────────────────
// Takip merkezinin asil sorusu "hangi is takildi". Asama kimde oldugunu
// soyler; bu iki olcu ne kadar suredir orada durdugunu soyler.

/** Bir günün milisaniyesi. */
const DAY_MS = 86_400_000;

/**
 * Kartın bulunduğu aşamada geçirdiği tam gün sayısı.
 *
 * stage_changed_at kullanılır, updated_at değil: metin otomatik kaydedildiği
 * için her harf updated_at'i tazeler ve takılı iş hep "bugün" görünürdü.
 * Gelecek bir tarih için 0 döner (saat farkından negatif gün çıkmasın).
 */
export function daysWaiting(since: string | null | undefined, now: Date = new Date()): number | null {
  if (!since) return null;
  const then = new Date(since).getTime();
  if (Number.isNaN(then)) return null;
  return Math.max(0, Math.floor((now.getTime() - then) / DAY_MS));
}

export type StaleLevel = 'OK' | 'WARN' | 'LATE';

/** Bir haftadır duran iş dikkat çeker, iki haftadır duran iş geç kalmıştır. */
export function staleLevel(days: number | null): StaleLevel {
  if (days === null) return 'OK';
  if (days >= 14) return 'LATE';
  if (days >= 7) return 'WARN';
  return 'OK';
}

/** Planlanan yayın günü geçmiş ama içerik hâlâ yayınlanmamış mı. */
export function isOverdue(plannedDate: string | null | undefined, stage: ContentStage, today: string): boolean {
  if (!plannedDate || stage === 'YAYINLANDI') return false;
  return plannedDate < today;
}

/**
 * Pull the 11-char video id out of any YouTube URL form (watch?v=, youtu.be/,
 * /shorts/, /live/), or accept a bare id. Returns null when nothing matches.
 */
export function extractYouTubeId(input: string): string | null {
  const s = input.trim();
  if (!s) return null;
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  const m = s.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/live\/|\/embed\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

/** Kartları ekleyip düzenleyebilen ve taşıyabilen roller. */
export const CONTENT_EDITOR_ROLES = ['ADMIN', 'PUBLISHER', 'YOUTUBER'] as const;
export const isContentEditor = (role: string): boolean => (CONTENT_EDITOR_ROLES as readonly string[]).includes(role);

/**
 * "Seslendirme senden bekleniyor" bildirimi.
 *
 * Metin hazır olduğunda ya da seslendiren seçildiğinde/değiştiğinde gider.
 */
export function voiceRequestNotification(title: string): { title: string; body: string } {
  return {
    title: '🎙 Seslendirme senden bekleniyor',
    body: `Metin hazır. "${title}" için sesi kaydedip linkini yükle.`,
  };
}

export const PLATFORM_COLORS: Record<ContentPlatform, { bg: string; color: string }> = {
  YOUTUBE:   { bg: 'var(--color-bg-tertiary)', color: 'var(--color-text-secondary)' },
  INSTAGRAM: { bg: 'var(--color-bg-tertiary)', color: 'var(--color-text-secondary)' },
  TIKTOK:    { bg: 'var(--color-bg-tertiary)', color: 'var(--color-text-secondary)' },
  TWITCH:    { bg: 'var(--color-bg-tertiary)', color: 'var(--color-text-secondary)' },
  X:         { bg: 'var(--color-bg-tertiary)', color: 'var(--color-text-secondary)' },
};
