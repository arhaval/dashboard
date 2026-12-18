'use server';

/**
 * Kartta "Motor'la yaz": kartın taslağından İçerik Motoru'na metin yazdırır.
 *
 * Motor yönetici aracıdır (`content-engine` sayfa yetkisi + ADMIN). Her
 * yazış Motor'da bir metin kaydı açar; böylece üretim, Motor'un geçmişinde
 * ve öğrenme sayfasında da görünür. Metin karta yazılmaz: kullanıcı sonucu
 * görür, "Metne koy" derse karttaki editör kendi kaydıyla (sürümlü) yazar.
 */

import { z } from 'zod';
import { userService } from '@/services';
import { aiEngineService } from '@/services/ai-engine.service';
import { generateScript } from '@/services/ai-engine.generate';
import { contentQueueService } from '@/services/content-queue.service';
import { permissionService } from '@/services/permission.service';
import {
  DURATION_OPTIONS,
  durationForCard,
  formatKeyForKind,
  platformForCard,
  type DurationOption,
} from '@/app/(dashboard)/motor/engine.constants';
import { contentIdSchema } from '@/lib/validations/content';

type Result<T = object> = ({ error: string } & Partial<T>) | ({ error?: undefined } & T);

const NO_ACCESS = { error: "Motor'u yalnız yönetici kullanabilir" };

async function motorUser() {
  const user = await userService.getCurrentUser();
  if (!user || user.role !== 'ADMIN') return null;
  const pages = await permissionService.getAllowedPages(user.role);
  return pages.includes('content-engine') ? user : null;
}

export interface MotorSetup {
  formats: { id: string; label: string }[];
  formatId: string;
  duration: DurationOption;
  /** Kartın metni; yoksa fikir açıklaması. */
  draft: string;
  /** Kartın notları ve kaynakları. */
  facts: string;
}

/** Pencerenin açılış değerleri: kartın türünden format, formatından süre. */
export async function motorSetup(cardId: unknown): Promise<Result<MotorSetup>> {
  if (!(await motorUser())) return NO_ACCESS;
  const parsed = contentIdSchema.safeParse(cardId);
  const card = parsed.success ? await contentQueueService.getByIdAdmin(parsed.data) : null;
  if (!card) return { error: 'İçerik bulunamadı' };

  const formats = await aiEngineService.getFormats();
  if (formats.length === 0) return { error: "Motor'da format tanımlı değil" };
  const wanted = formatKeyForKind(card.category);
  return {
    formats: formats.map((f) => ({ id: f.id, label: f.label })),
    formatId: (formats.find((f) => f.key === wanted) ?? formats[0]).id,
    duration: durationForCard(card.content_type),
    draft: card.content_text?.trim() || card.description?.trim() || '',
    facts: card.notes?.trim() ?? '',
  };
}

const writeSchema = z.object({
  cardId: contentIdSchema,
  formatId: z.uuid(),
  duration: z.enum(DURATION_OPTIONS),
  draft: z.string().trim().max(20_000),
  facts: z.string().trim().max(20_000),
}).refine((v) => v.draft.length > 0 || v.facts.length > 0, { message: 'Taslak ya da bilgi yaz: Motor bilgi uyduramaz.' });

export interface MotorDraft {
  text: string;
  notes: string[];
  /** Motor'daki kaydı (ayrıntı ve geçmiş için). */
  scriptId: string;
}

export async function writeWithMotor(input: unknown): Promise<Result<MotorDraft>> {
  const user = await motorUser();
  if (!user) return NO_ACCESS;
  const parsed = writeSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { cardId, formatId, duration, draft, facts } = parsed.data;

  const card = await contentQueueService.getByIdAdmin(cardId);
  if (!card) return { error: 'İçerik bulunamadı' };

  const created = await aiEngineService.createScript({
    title: card.title,
    topic: card.description?.trim() || null,
    formatId,
    platform: platformForCard(card.content_type),
    targetDuration: duration,
    draftText: draft || null,
    sourceFacts: facts || null,
    userId: user.id,
  });
  if (!created.id) return { error: created.error ?? 'Motor kaydı açılamadı' };

  const res = await generateScript(created.id, user.id);
  if (res.error !== undefined || !res.output) return { error: res.error ?? 'Motor metin döndürmedi' };
  return { text: res.output, notes: res.notes ?? [], scriptId: created.id };
}
