/** İçerik panosu girdileri. Sunucu eylemleri (icerik-plani/queue-actions.ts) her çağrıda doğrular. */

import { z } from 'zod';
import { KIND_KEYS, STAGE_KEYS } from '@/lib/content-board';

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tarih geçersiz').nullable();
const person = z.uuid().nullable();
const longText = z.string().max(20_000, 'Metin çok uzun').nullable();
/** Yalnız http(s): "javascript:" gibi bağlantılar panelde tıklanabilir olmasın. */
const link = z.url({ protocol: /^https?$/, message: 'Bağlantı http:// ya da https:// ile başlamalı' }).max(2_000);

export const contentIdSchema = z.uuid();

export const contentFieldsSchema = z.object({
  title: z.string().trim().min(1, 'Başlık boş olamaz').max(300, 'Başlık çok uzun'),
  content_type: z.string().max(60).nullable(),
  /** İçerik türü (KIND_OPTIONS). */
  category: z.enum(KIND_KEYS, { message: 'İçerik türü geçersiz' }).nullable(),
  shoot_type: z.enum(['STOK', 'STUDYO', 'HIBRIT']).nullable(),
  timeliness: z.enum(['GUNDEM', 'ZAMANSIZ']).nullable(),
  priority: z.enum(['ACIL', 'NORMAL', 'DUSUK']),
  shoot_date: day,
  planned_date: day,
  owner_id: person,
  voiced_by: person,
  edited_by: person,
  voice_status: z.enum(['GEREKLI_DEGIL', 'BEKLENIYOR', 'TAMAMLANDI']),
  description: longText,
  notes: longText,
  edit_notes: longText,
  voice_url: link.nullable(),
  video_url: link.nullable(),
  media_links: z.array(z.object({ label: z.string().trim().max(120), url: link })).max(50),
}).strict();

const scriptText = z.string().max(100_000, 'Metin çok uzun');

/** Yalnız başlık zorunlu; geri kalan her alan sonradan doldurulabilir. Metin yalnız burada ve saveText'te yazılır. */
export const createContentSchema = contentFieldsSchema.partial().required({ title: true }).extend({ content_text: scriptText.nullable().optional() });
export const updateContentSchema = contentFieldsSchema.partial();

export const saveTextSchema = z.object({
  id: z.uuid(),
  text: scriptText,
  /** Yazmaya başlarken görülen sürüm; arada başkası yazdıysa kayıt reddedilir. */
  baseVersion: z.number().int().nonnegative(),
});

export const planShootsSchema = z.object({
  ids: z.array(z.uuid()).min(1, 'En az bir metin seç').max(50).refine((v) => new Set(v).size === v.length, 'Aynı içerik iki kez seçilmiş'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Çekim tarihi geçersiz'),
});

export const stageSchema = z.enum(STAGE_KEYS);

const count = z.number().int().nonnegative().nullable();
export const publicationsSchema = z.array(z.object({
  platform: z.enum(['YOUTUBE', 'INSTAGRAM', 'TIKTOK', 'X', 'TWITCH']),
  url: link.nullable(),
  external_id: z.string().max(100).nullable(),
  published_at: z.iso.datetime({ message: 'Yayın tarihi geçersiz' }).nullable().optional(),
  title: z.string().max(300).nullable().optional(),
  views: count, likes: count, comments: count,
  impressions: count.optional(), shares: count.optional(), saves: count.optional(), followers_gained: count.optional(),
})).min(1, 'En az bir platform seç').max(5);

export type ContentFieldsInput = z.infer<typeof updateContentSchema>;
export type CreateContentInput = z.infer<typeof createContentSchema>;
