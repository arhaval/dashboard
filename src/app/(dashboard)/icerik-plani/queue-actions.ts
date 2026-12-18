'use server';

/**
 * İçerik panosunun sunucu eylemleri. Her eylem oturumu, yetkiyi ve girdiyi
 * burada denetler; taşıma ve ücret kuralları src/lib/content-board.ts'ten gelir
 * (istemcinin gösterdiğiyle aynı kural).
 *
 * Yetki: Admin/Yayıncı/Youtuber her kartı yönetir. Seslendiren yalnız kendi
 * sesini, kurgucu yalnız kendi kurgusunu teslim eder.
 */

import { revalidatePath } from 'next/cache';
import { userService, workItemService } from '@/services';
import { contentQueueService } from '@/services/content-queue.service';
import { permissionService } from '@/services/permission.service';
import { notificationService } from '@/services/notification.service';
import { publicationMetricsService } from '@/services/publication-metrics.service';
import { contentMatchService } from '@/services/content-match.service';
import type { CardResult } from '@/lib/content-match';
import type { ForecastModel } from '@/lib/content-forecast';
import { contentForecastService } from '@/services/content-forecast.service';
import {
  billingChange, billingPlan, canPlanShoot, checkMove, contentHref, initialStage, LONG_FORMAT, needsKind, notices, resolvePublishedDate, suggestedVoiceStatus,
  type ContentStage, type Notice,
} from '@/lib/content-board';
import {
  contentIdSchema, createContentSchema, planShootsSchema, publicationsSchema, saveTextSchema, stageSchema, updateContentSchema,
  type ContentFieldsInput,
} from '@/lib/validations/content';
import { todayTR, trDayOf } from '@/lib/utils/dates';
import type { User } from '@/types';
import {
  isContentEditor, voiceRequestNotification,
  type ContentQueueItem, type PublicationInput, type TextVersion,
} from './content-queue.constants';

type Result<T = object> = ({ error: string } & Partial<T>) | ({ error?: undefined } & T);

const PATH = '/icerik-plani';
const NO_ACCESS = { error: 'Bu işlem için yetkin yok' };
const withBody = (c: ContentQueueItem) => ({ ...c, has_body: Boolean(c.content_text?.trim()) });

async function pageUser(): Promise<User | null> {
  const user = await userService.getCurrentUser();
  if (!user) return null;
  const pages = await permissionService.getAllowedPages(user.role);
  return pages.includes('content-plan') ? user : null;
}

/** Oturum + kart; ikisinden biri yoksa hata. */
async function openCard(id: unknown): Promise<{ error: string } | { error?: undefined; user: User; card: ContentQueueItem }> {
  const user = await pageUser();
  if (!user) return NO_ACCESS;
  const parsed = contentIdSchema.safeParse(id);
  const card = parsed.success ? await contentQueueService.getByIdAdmin(parsed.data) : null;
  return card ? { user, card } : { error: 'İçerik bulunamadı' };
}

const ownsVoice = (u: User, c: ContentQueueItem) => c.voiced_by === u.id && c.stage !== 'YAYINLANDI';
const ownsEdit = (u: User, c: ContentQueueItem) =>
  c.stage === 'KURGUDA' && (c.edited_by === u.id || (!c.edited_by && u.role === 'EDITOR'));

const NOTICE_TEXT: Record<Exclude<Notice['kind'], 'VOICE'>, (title: string) => { title: string; body: string }> = {
  VOICE_DONE: (t) => ({ title: '🎙 Ses geldi', body: `"${t}" seslendirildi. Kurguda'ya taşıyabilirsin.` }),
  EDIT: (t) => ({ title: '🎬 Kurgu senden bekleniyor', body: `"${t}" için her şey hazır, kurguya başlayabilirsin.` }),
  READY: (t) => ({ title: '✅ Yayına hazır', body: `"${t}" yayınlanmayı bekliyor.` }),
};

/** Sıra kime geçtiyse ona haber verir (kural: content-board notices). İşlemi yapana gitmez. */
async function notifyNext(before: ContentQueueItem | null, after: ContentQueueItem, byUserId: string) {
  for (const { kind, to } of notices(before && withBody(before), withBody(after))) {
    await notificationService.notify({
      ...(kind === 'VOICE' ? voiceRequestNotification(after.title) : NOTICE_TEXT[kind](after.title)),
      ...('userId' in to ? { userIds: [to.userId] } : { roles: [to.role] }),
      url: contentHref(after.id),
      tag: `content-${after.id}`,
      excludeUserId: byUserId,
    });
  }
}

// ── Okuma ───────────────────────────────────────────────────────────────────

export interface ContentDetail {
  card: ContentQueueItem;
  versions: TextVersion[];
  publications: PublicationInput[];
  /** Bağlı videoların sonucu; yalnız yöneticiye (izlenme sayıları). */
  results: CardResult[];
  /** "Motor'la yaz" düğmesi: Motor yönetici aracıdır. */
  motor: boolean;
  /** "Tutar mı?" modeli; yalnız yöneticiye ve Reels kartında (model Reels'ten kurulu). */
  forecastModel: ForecastModel | null;
}

export async function loadContent(id: string): Promise<Result<ContentDetail>> {
  const opened = await openCard(id);
  if (opened.error !== undefined) return { error: opened.error };
  const admin = opened.user.role === 'ADMIN';
  const short = opened.card.content_type !== LONG_FORMAT;
  const [versions, publications, results, forecastModel] = await Promise.all([
    contentQueueService.getTextVersions(id),
    contentQueueService.getPublicationsForCards([id]),
    admin ? contentMatchService.resultsForCard(opened.card.id) : Promise.resolve([]),
    admin && short ? contentForecastService.model().catch(() => null) : Promise.resolve(null),
  ]);
  return { card: opened.card, versions, publications, results, motor: admin, forecastModel };
}

// ── Ekleme ve düzenleme ─────────────────────────────────────────────────────

export async function createContent(input: unknown): Promise<Result<{ id: string }>> {
  const user = await pageUser();
  if (!user || !isContentEditor(user.role)) return NO_ACCESS;
  const parsed = createContentSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const fields = parsed.data;
  const voice_status = suggestedVoiceStatus(fields.shoot_type ?? null, {
    voice_status: fields.voice_status ?? 'BEKLENIYOR',
    voiced_by: fields.voiced_by ?? null,
  });
  const content_text = fields.content_text?.trim() || null;
  const res = await contentQueueService.create({
    ...fields, voice_status, content_text, created_by: user.id,
    stage: initialStage(content_text, fields.category),
    ...(content_text && { text_updated_by: user.id, text_updated_at: new Date().toISOString() }),
  });
  if (res.error || !res.item) return { error: res.error ?? 'İçerik eklenemedi' };
  await notifyNext(null, res.item, user.id);
  revalidatePath(PATH);
  return { id: res.item.id };
}

/** Rolün değiştirebileceği alanlar; yetkisiz alan gelirse null. */
function allowedPatch(user: User, card: ContentQueueItem, patch: ContentFieldsInput): ContentFieldsInput | null {
  if (isContentEditor(user.role)) return patch;
  const own = new Set<string>([
    ...(ownsVoice(user, card) ? ['voice_url', 'voice_status'] : []),
    ...(ownsEdit(user, card) ? ['video_url'] : []),
  ]);
  const keys = Object.keys(patch);
  if (keys.length === 0 || !keys.every((k) => own.has(k))) return null;
  return patch.voice_status === 'GEREKLI_DEGIL' ? null : patch;
}

/** Yayınlanmış kartta kişi düzeltmesi: ücret kaydı da düzelir, ikincisi açılmaz. */
async function correctBilling(card: ContentQueueItem, patch: ContentFieldsInput): Promise<{ error?: string; apply: () => Promise<{ error?: string }> }> {
  const none = { apply: async () => ({}) };
  if (card.stage !== 'YAYINLANDI') return none;
  const next = { ...card, ...patch };
  const before = billingPlan(card);
  const after = billingPlan(next);
  const jobs = await workItemService.getContentJobs(card.id);
  const changes = (['VOICE', 'EDIT'] as const).map((t) => billingChange(t, before, after, jobs));
  const blocked = changes.find((c) => c.kind === 'BLOCKED');
  if (blocked?.kind === 'BLOCKED') return { error: blocked.reason, ...none };
  return {
    apply: async () => {
      for (const c of changes) {
        const res = c.kind === 'REASSIGN' ? await workItemService.reassignContentDraft(c.jobId, c.userId)
          : c.kind === 'OPEN' ? await workItemService.openContentDrafts({ contentId: card.id, title: next.title, jobs: [c.job], workDate: todayTR() })
          : {};
        if (res.error) return res;
      }
      return {};
    },
  };
}

export async function updateContent(id: string, input: unknown): Promise<Result<{ card: ContentQueueItem }>> {
  const opened = await openCard(id);
  if (opened.error !== undefined) return { error: opened.error };
  const { user, card } = opened;
  const parsed = updateContentSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const patch = allowedPatch(user, card, parsed.data);
  if (!patch) return NO_ACCESS;

  if (patch.category === null && card.category && needsKind(card.stage)) {
    return { error: 'İçerik türü "Metin hazır"dan itibaren boş bırakılamaz; başka bir tür seçebilirsin.' };
  }

  // Çekim türü değişti, ses durumu elle verilmedi → uygun durumu öner.
  if (patch.shoot_type !== undefined && patch.voice_status === undefined && card.stage !== 'YAYINLANDI') {
    patch.voice_status = suggestedVoiceStatus(patch.shoot_type, { voice_status: card.voice_status, voiced_by: patch.voiced_by ?? card.voiced_by });
  }

  const billing = await correctBilling(card, patch);
  if (billing.error) return { error: billing.error };
  const applied = await billing.apply();
  if (applied.error) return { error: applied.error };

  const res = await contentQueueService.update(card.id, patch);
  if (res.error || !res.item) return { error: res.error ?? 'Kaydedilemedi' };
  await notifyNext(card, res.item, user.id);
  revalidatePath(PATH);
  return { card: res.item };
}

// ── Metin ───────────────────────────────────────────────────────────────────

export async function saveContentText(input: unknown): Promise<Result<{ version: number }> & { conflict?: boolean }> {
  const parsed = saveTextSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const user = await pageUser();
  if (!user || !isContentEditor(user.role)) return NO_ACCESS;
  const res = await contentQueueService.saveText({ ...parsed.data, userId: user.id });
  if (res.conflict) return { error: 'Bu metni sen yazarken başka biri değiştirdi.', conflict: true };
  if (res.error || res.version === undefined) return { error: res.error ?? 'Metin kaydedilemedi' };
  revalidatePath(PATH);
  return { version: res.version };
}

/** Metni bütünüyle değiştirir; şu anki metin önce sürüm olarak saklanır, kaybolmaz. */
async function replaceText(card: ContentQueueItem, text: string): Promise<Result<ContentDetail>> {
  const pinned = await contentQueueService.pinCurrentText(card);
  if (pinned.error) return { error: pinned.error };
  const saved = await saveContentText({ id: card.id, text, baseVersion: card.text_version });
  return saved.error ? { error: saved.error } : loadContent(card.id);
}

/** Eski sürüme döner. */
export async function restoreTextVersion(id: string, versionId: string): Promise<Result<ContentDetail>> {
  const opened = await openCard(id);
  if (opened.error !== undefined) return { error: opened.error };
  const { user, card } = opened;
  if (!isContentEditor(user.role)) return NO_ACCESS;
  const version = (await contentQueueService.getTextVersions(card.id)).find((v) => v.id === versionId);
  if (!version) return { error: 'Sürüm bulunamadı' };
  return replaceText(card, version.content_text);
}

/**
 * Motor'un yazdığını metne koyar. Arada metin değiştiyse yazmaz (karttaki
 * editörün çakışma kuralı); kullanıcı güncel metni yükleyip yeniden dener.
 */
export async function applyMotorText(id: string, text: string, baseVersion: number): Promise<Result<ContentDetail>> {
  const opened = await openCard(id);
  if (opened.error !== undefined) return { error: opened.error };
  const { user, card } = opened;
  if (user.role !== 'ADMIN') return NO_ACCESS;
  const parsed = saveTextSchema.safeParse({ id, text, baseVersion });
  if (!parsed.success || !text.trim()) return { error: 'Metin boş olamaz' };
  if (card.text_version !== baseVersion) return { error: 'Bu sırada metin değişti. Kartı yeniden aç, sonra tekrar koy.' };
  return replaceText(card, text);
}

const ASK_TEXT = { KIND: 'Önce içerik türünü seç', SHOOT_DATE: 'Çekim tarihi gerekli', PUBLISH: 'Yayınlamak için platformları gir' } as const;

// ── Aşama ───────────────────────────────────────────────────────────────────

export async function moveContent(id: string, target: ContentStage, options: { shootDate?: string } = {}): Promise<Result<{ card: ContentQueueItem }>> {
  const opened = await openCard(id);
  if (opened.error !== undefined) return { error: opened.error };
  const { user, card } = opened;
  const stage = stageSchema.safeParse(target);
  const extra = updateContentSchema.safeParse(options.shootDate ? { shoot_date: options.shootDate } : {});
  if (!stage.success || !extra.success) return { error: 'Geçersiz aşama ya da tarih' };

  const editorDelivery = stage.data === 'YAYINA_HAZIR' && ownsEdit(user, card);
  if (!isContentEditor(user.role) && !editorDelivery) return NO_ACCESS;

  const check = checkMove({ ...withBody(card), ...extra.data }, stage.data);
  if (check.kind === 'BLOCKED') return { error: check.reason };
  if (check.kind === 'ASK') return { error: ASK_TEXT[check.what] };

  // Kurgucusu seçilmemiş işi teslim eden editör, kurgucudur. Başkası taşırsa
  // kişi boş kalır: ücret kartı taşıyana değil işi yapana açılır.
  const claim = editorDelivery && !card.edited_by && user.role === 'EDITOR' ? { edited_by: user.id } : {};
  const res = await contentQueueService.update(card.id, { ...extra.data, ...claim, stage: stage.data });
  if (res.error || !res.item) return { error: res.error ?? 'Taşınamadı' };
  await notifyNext(card, res.item, user.id);
  revalidatePath(PATH);
  return { card: res.item };
}

/** Seçilen hazır metinlerin çekimini aynı güne planlar. Biri uygun değilse hiçbiri taşınmaz. */
export async function planShoots(input: unknown): Promise<Result<{ count: number }>> {
  const user = await pageUser();
  if (!user || !isContentEditor(user.role)) return NO_ACCESS;
  const parsed = planShootsSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { ids, date } = parsed.data;
  const cards = await contentQueueService.getByIdsAdmin(ids);
  const unfit = cards.find((c) => !canPlanShoot(c));
  if (cards.length !== ids.length || unfit) {
    return { error: `${unfit ? `“${unfit.title}”` : 'Seçilen bir içerik'} artık "Metin hazır"da değil ya da çekim gerektirmiyor. Listeyi yenileyip tekrar dene.` };
  }
  const res = await contentQueueService.planShoots(ids, date);
  if (res.error) return { error: res.error };
  revalidatePath(PATH);
  return { count: ids.length };
}

// ── Yayın ───────────────────────────────────────────────────────────────────

function revalidatePublished() {
  for (const path of [PATH, '/work-items', '/fikir-havuzu', '/icerik-performansi']) revalidatePath(path);
}

/** Platform kayıtlarını yazar; metni içerik kütüphanesine bağlar ve elle girilen sayıyı ölçüm geçmişine ekler. */
async function writePublications(card: ContentQueueItem, publications: PublicationInput[]): Promise<{ error?: string }> {
  const saved = await contentQueueService.savePublications(card.id, publications);
  if (saved.error) return saved;
  await contentQueueService.linkScriptToContent(publications, card.content_text);
  await publicationMetricsService.recordManualEntry(card.id).catch(() => null);
  return {};
}

const publishedFields = (card: ContentQueueItem, publications: PublicationInput[]) => ({
  platforms: publications.map((p) => p.platform),
  published_date: resolvePublishedDate(
    publications.map((p) => (p.published_at ? trDayOf(p.published_at) : null)), card.published_date, todayTR()
  ),
});

/** Yayınlar: platform kayıtları + kart kapanır + işi yapanlara ücret taslağı açılır. */
export async function publishContent(id: string, input: unknown): Promise<Result> {
  const opened = await openCard(id);
  if (opened.error !== undefined) return { error: opened.error };
  const { user, card } = opened;
  if (!isContentEditor(user.role)) return NO_ACCESS;
  const parsed = publicationsSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const check = checkMove(withBody(card), 'YAYINLANDI');
  if (card.stage === 'YAYINLANDI') return { error: 'Bu içerik zaten yayınlanmış' };
  if (check.kind === 'BLOCKED') return { error: check.reason };
  if (check.kind === 'ASK' && check.what === 'KIND') return { error: ASK_TEXT.KIND };

  const written = await writePublications(card, parsed.data);
  if (written.error) return { error: written.error };
  // Önce taslaklar, sonra kartı kapatma: arada hata olursa yeniden "Yayınla"
  // demek yeterli. Taslak içerik başına tekildir, tekrar denemek çoğaltmaz.
  const drafts = await workItemService.openContentDrafts({
    contentId: card.id, title: card.title, jobs: billingPlan(card), workDate: todayTR(),
  });
  if (drafts.error) return { error: `Ücret taslağı açılamadı, içerik yayınlanmadı: ${drafts.error}` };
  const res = await contentQueueService.update(card.id, { stage: 'YAYINLANDI', ...publishedFields(card, parsed.data) });
  if (res.error) return { error: res.error };
  revalidatePublished();
  return {};
}

/** Yayınlanmış kartın link, tarih ve elle girilen sayılarını düzeltir. Ücret kaydına dokunmaz. */
export async function updatePublications(id: string, input: unknown): Promise<Result> {
  const opened = await openCard(id);
  if (opened.error !== undefined) return { error: opened.error };
  const { user, card } = opened;
  if (!isContentEditor(user.role)) return NO_ACCESS;
  if (card.stage !== 'YAYINLANDI') return { error: 'İçerik henüz yayınlanmadı' };
  const parsed = publicationsSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const written = await writePublications(card, parsed.data);
  if (written.error) return { error: written.error };
  const res = await contentQueueService.update(card.id, publishedFields(card, parsed.data));
  if (res.error) return { error: res.error };
  revalidatePublished();
  return {};
}

// ── Silme ───────────────────────────────────────────────────────────────────

export async function deleteContent(id: string): Promise<{ success: boolean; error?: string }> {
  const opened = await openCard(id);
  if (opened.error !== undefined) return { success: false, error: opened.error };
  if (!isContentEditor(opened.user.role)) return { success: false, ...NO_ACCESS };
  const res = await contentQueueService.delete(opened.card.id);
  if (res.success) revalidatePath(PATH);
  return res;
}
