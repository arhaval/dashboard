/**
 * İçerik panosunun saf katmanı: aşamalar, seçenekler, taşıma kuralları, filtre
 * ve sayımlar. Veritabanına dokunmaz; istemci ve sunucu AYNI kuralı buradan
 * okur (testi: scripts/check-content-board.ts).
 *
 * Aşama `content_queue.stage` sütunundadır; eski status/has_* alanlarını
 * veritabanı tetikleyicisi eşler (20261217_content_board.sql).
 */

import type { BadgeTone } from '@/components/ui/badge';
import { addDaysISO, weekStartOf } from '@/lib/utils/dates';

// ── Aşamalar ────────────────────────────────────────────────────────────────

export const STAGES = [
  { key: 'FIKIR',              label: 'Fikirler',            color: 'var(--color-text-muted)' },
  { key: 'METIN_HAZIRLANIYOR', label: 'Metin hazırlanıyor',  color: 'var(--color-text-secondary)' },
  { key: 'METIN_HAZIR',        label: 'Metin hazır',         color: 'var(--color-info)' },
  { key: 'CEKIM_PLANLANDI',    label: 'Çekim planlandı',     color: 'var(--color-warning)' },
  { key: 'KURGUDA',            label: 'Kurguda',             color: 'var(--color-purple)' },
  { key: 'YAYINA_HAZIR',       label: 'Yayına hazır',        color: 'var(--color-success)' },
  { key: 'YAYINLANDI',         label: 'Yayınlandı',          color: 'var(--color-border-hover)' },
] as const;

export type ContentStage = (typeof STAGES)[number]['key'];

export const STAGE_KEYS = STAGES.map((s) => s.key) as [ContentStage, ...ContentStage[]];
export const stageMeta = (stage: ContentStage) => STAGES.find((s) => s.key === stage) ?? STAGES[0];
export const stageLabel = (stage: ContentStage): string => stageMeta(stage).label;
export const stageIndex = (stage: ContentStage): number => STAGE_KEYS.indexOf(stage);

// ── Seçenekler ──────────────────────────────────────────────────────────────

export interface Option<T extends string = string> { value: T; label: string; tone?: BadgeTone }

/** Format, mevcut content_type değerleriyle saklanır; eski kayıtlar aynen okunur. */
export const FORMAT_OPTIONS = [
  { value: 'Short / Reels', label: 'Reels',              tone: 'neutral' },
  { value: 'Video',         label: 'YouTube uzun video', tone: 'neutral' },
] as const satisfies readonly Option[];

/**
 * Çekim türü = içerik nasıl üretilir. Adlar ekibin ilk bakışta anlayacağı
 * dildedir (kod değerleri değişmez):
 *   STOK   → stok görüntü üstüne seslendirme; çekim yok, seslendirmen bekler.
 *   STUDYO → stüdyoda kamera önünde çekim; ses çekimde alınır.
 *   HIBRIT → çekim + stok görüntü; ses çekimde alınır.
 */
export const SHOOT_OPTIONS = [
  { value: 'STOK',   label: 'Yalnız ses',    tone: 'info' },
  { value: 'STUDYO', label: 'Stüdyo çekimi', tone: 'accent' },
  { value: 'HIBRIT', label: 'Çekim + stok',  tone: 'warning' },
] as const satisfies readonly Option[];

export const TIMELINESS_OPTIONS = [
  { value: 'GUNDEM',   label: 'Gündem',   tone: 'success' },
  { value: 'ZAMANSIZ', label: 'Zamansız', tone: 'neutral' },
] as const satisfies readonly Option[];

export const PRIORITY_OPTIONS = [
  { value: 'ACIL',   label: 'Acil',   tone: 'error' },
  { value: 'NORMAL', label: 'Normal', tone: 'neutral' },
  { value: 'DUSUK',  label: 'Düşük',  tone: 'neutral' },
] as const satisfies readonly Option[];

export const VOICE_OPTIONS = [
  { value: 'GEREKLI_DEGIL', label: 'Gerekli değil', tone: 'neutral' },
  { value: 'BEKLENIYOR',    label: 'Bekleniyor',    tone: 'warning' },
  { value: 'TAMAMLANDI',    label: 'Tamamlandı',    tone: 'success' },
] as const satisfies readonly Option[];

/**
 * İçerik türü — `content_queue.category`. TEK kaynak: form, filtre, sunucu
 * doğrulaması ve ileride İçerik Performansı buradan okur.
 * Yeni tür: buraya satır eklemek yeterli. `value` veritabanına yazılır: büyük
 * harf ve alt çizgi, Türkçe karakter yok, bir kez kullanıldıktan sonra
 * DEĞİŞTİRİLMEZ (eski kayıtlar sahipsiz kalır). `label` serbestçe değişebilir.
 */
export const KIND_OPTIONS = [
  { value: 'HIKAYE',         label: 'Hikâye' },
  { value: 'HABER',          label: 'Haber' },
  { value: 'ANALIZ',         label: 'Analiz' },
  { value: 'BELGESEL',       label: 'Belgesel' },
  { value: 'BILGI',          label: 'Bilgi' },
  { value: 'YORUM_TARTISMA', label: 'Yorum / Tartışma' },
  { value: 'EGLENCE',        label: 'Eğlence' },
  { value: 'DIGER',          label: 'Diğer' },
] as const satisfies readonly Option[];

export type ContentKind = (typeof KIND_OPTIONS)[number]['value'];
export const KIND_KEYS = KIND_OPTIONS.map((k) => k.value) as [ContentKind, ...ContentKind[]];

export type ShootType = (typeof SHOOT_OPTIONS)[number]['value'];
export type Timeliness = (typeof TIMELINESS_OPTIONS)[number]['value'];
export type Priority = (typeof PRIORITY_OPTIONS)[number]['value'];
export type VoiceStatus = (typeof VOICE_OPTIONS)[number]['value'];

export const optionOf = (options: readonly Option[], value: string | null | undefined): Option | null =>
  options.find((o) => o.value === value) ?? null;

/** Bilinen formatın kısa adı; eski formatlar ("Gönderi / Post") olduğu gibi. */
export const formatLabel = (contentType: string | null | undefined): string | null =>
  contentType ? optionOf(FORMAT_OPTIONS, contentType)?.label ?? contentType : null;

/** Listedeki bir tür mü? Eski serbest metin ("Gündem Özel") tür sayılmaz. */
export const isKind = (kind: string | null): boolean => KIND_OPTIONS.some((k) => k.value === kind);

/** Tür adı; listede olmayan eski bir değer varsa olduğu gibi gösterilir. */
export const kindLabel = (kind: string | null | undefined): string | null =>
  kind ? optionOf(KIND_OPTIONS, kind)?.label ?? kind : null;

/** 11 → "#0011" */
export const contentNo = (no: number): string => `#${String(no).padStart(4, '0')}`;

/** Kartı doğrudan açan adres (ana sayfa, görev, bildirim, profil). */
export const contentHref = (id: string): string => `/icerik-plani?kart=${id}`;

// ── Kart (kuralların ihtiyaç duyduğu alanlar) ───────────────────────────────

export interface StageCard {
  stage: ContentStage;
  shoot_type: ShootType | null;
  shoot_date: string | null;
  voice_status: VoiceStatus;
  category: string | null;
  has_body: boolean;
}

// ── Taşıma ──────────────────────────────────────────────────────────────────

export type MoveResult =
  | { kind: 'OK' }
  /** Taşımadan önce kullanıcıdan bilgi istenir. */
  | { kind: 'ASK'; what: 'KIND' | 'SHOOT_DATE' | 'PUBLISH' }
  | { kind: 'BLOCKED'; reason: string };

/** Bu aşamadan itibaren içerik türü bilinmeli. */
export const needsKind = (stage: ContentStage): boolean => stageIndex(stage) >= stageIndex('METIN_HAZIR');

/** Yeni kart hangi aşamada açılır: metin + tür varsa doğrudan havuza (stoklama), tür eksikse bir adım geride. */
export const initialStage = (text: string | null | undefined, kind: string | null | undefined): ContentStage =>
  !text?.trim() ? 'FIKIR' : isKind(kind ?? null) ? 'METIN_HAZIR' : 'METIN_HAZIRLANIYOR';

/** Kart bu aşamaya taşınabilir mi. Geri taşımak serbest; yayınlanan kart kilitli. */
export function checkMove(card: StageCard, target: ContentStage): MoveResult {
  if (card.stage === target) return { kind: 'OK' };
  if (card.stage === 'YAYINLANDI') {
    return { kind: 'BLOCKED', reason: 'Yayınlanan içerik geri alınamaz. Bilgilerini kartın içinden düzeltebilirsin.' };
  }
  if (target === 'METIN_HAZIR' && !card.has_body) {
    return { kind: 'BLOCKED', reason: 'Metin boş. Önce seslendirme metnini yaz.' };
  }
  if (target === 'CEKIM_PLANLANDI' && card.shoot_type === 'STOK') {
    return { kind: 'BLOCKED', reason: 'Yalnız ses içeriğinde çekim yok. Seslendirme bitince doğrudan Kurguda\'ya taşı.' };
  }
  if (target === 'YAYINLANDI' && card.voice_status === 'BEKLENIYOR') {
    return { kind: 'BLOCKED', reason: 'Seslendirme hâlâ bekleniyor. Önce "Tamamlandı" ya da "Gerekli değil" seç.' };
  }
  // "Metin hazır"a girerken ya da onu atlarken tür seçilmiş olmalı; bu çizgiyi
  // geçmiş (ve yayınlanmış) eski kartlar etkilenmez.
  if (!isKind(card.category) && needsKind(target) && !needsKind(card.stage)) return { kind: 'ASK', what: 'KIND' };
  if (target === 'CEKIM_PLANLANDI') {
    if (!card.shoot_date) return { kind: 'ASK', what: 'SHOOT_DATE' };
  }
  if (target === 'YAYINLANDI') return { kind: 'ASK', what: 'PUBLISH' };
  return { kind: 'OK' };
}

/** "Taşı" menüsünde gösterilecek aşamalar: stok içerikte çekim hiç çıkmaz. */
export const moveTargets = (card: StageCard): ContentStage[] =>
  card.stage === 'YAYINLANDI' ? [] : STAGE_KEYS.filter((s) => s !== card.stage && !(s === 'CEKIM_PLANLANDI' && card.shoot_type === 'STOK'));

/**
 * Çekim türü seçilince seslendirme önerisi: stüdyo ve hibritte ses çekimde
 * alınır. Kişi seçilmişse ya da ses tamamlanmışsa kullanıcının kararına dokunmaz.
 */
export function suggestedVoiceStatus(
  shootType: ShootType | null,
  current: { voice_status: VoiceStatus; voiced_by: string | null },
): VoiceStatus {
  if (!shootType || current.voiced_by || current.voice_status === 'TAMAMLANDI') return current.voice_status;
  return shootType === 'STOK' ? 'BEKLENIYOR' : 'GEREKLI_DEGIL';
}

/** Metni bitmiş ama sesi henüz alınmamış kart (kişi seçilmemiş olabilir). */
export const voicePending = (c: { stage: ContentStage; voice_status: VoiceStatus }): boolean =>
  c.voice_status === 'BEKLENIYOR' && stageIndex(c.stage) >= stageIndex('METIN_HAZIR') && c.stage !== 'YAYINLANDI';

/** Metin bitti, kişi belli, ses bekleniyor: top seslendirende. */
export const voiceDue = (c: StageCard & { voiced_by: string | null }): boolean =>
  voicePending(c) && Boolean(c.voiced_by) && c.has_body;

/** Kurguda ve sesi de hazır (ya da gereksiz): top kurgucuda. */
export const editDue = (c: { stage: ContentStage; voice_status: VoiceStatus }): boolean => c.stage === 'KURGUDA' && c.voice_status !== 'BEKLENIYOR';

/** Sırası gelen işin türü: seslendirme ya da kurgu. */
export type TurnKind = 'VOICE' | 'EDIT';

type TurnCard = StageCard & { voiced_by: string | null; edited_by: string | null };

/**
 * "Sıra sende": bu kişinin şimdi teslim etmesi gereken kartlar. Kartın içindeki
 * teslim çubuğuyla aynı kural: seslendirme atanana, kurgu atanana ya da
 * atanmamışsa kurgucu rolüne düşer.
 */
export function myTurn<C extends TurnCard>(cards: C[], userId: string, role: string): { card: C; kind: TurnKind }[] {
  const out: { card: C; kind: TurnKind }[] = [];
  for (const card of cards) {
    if (voiceDue(card) && card.voiced_by === userId) out.push({ card, kind: 'VOICE' });
    else if (editDue(card) && (card.edited_by === userId || (!card.edited_by && role === 'EDITOR'))) out.push({ card, kind: 'EDIT' });
  }
  return out;
}

// ── Bildirim: sıra kime geçti ───────────────────────────────────────────────

type NoticeCard = StageCard & { voiced_by: string | null; edited_by: string | null; owner_id: string | null; created_by: string | null };

/** `to` kişi kimliği ya da rol. */
export interface Notice { kind: 'VOICE' | 'VOICE_DONE' | 'EDIT' | 'READY'; to: { userId: string } | { role: 'EDITOR' | 'ADMIN' } }

/**
 * Değişiklikten sonra kime haber gitmeli. Sıra zaten o kişideyse tekrar gitmez.
 * Ses, kart kurguya geçmeden teslim edilirse kartın sorumlusuna haber verilir:
 * aksi halde biten iş "Metin hazır"da fark edilmeden beklerdi.
 */
export function notices(before: NoticeCard | null, after: NoticeCard): Notice[] {
  const out: Notice[] = [];
  if (voiceDue(after) && after.voiced_by && !(before && voiceDue(before) && before.voiced_by === after.voiced_by)) {
    out.push({ kind: 'VOICE', to: { userId: after.voiced_by } });
  }
  if (before && voiceDue(before) && after.voice_status === 'TAMAMLANDI' && stageIndex(after.stage) < stageIndex('KURGUDA')) {
    const owner = after.owner_id ?? after.created_by;
    out.push({ kind: 'VOICE_DONE', to: owner ? { userId: owner } : { role: 'ADMIN' } });
  }
  if (editDue(after) && !(before && editDue(before) && before.edited_by === after.edited_by)) {
    out.push({ kind: 'EDIT', to: after.edited_by ? { userId: after.edited_by } : { role: 'EDITOR' } });
  }
  if (after.stage === 'YAYINA_HAZIR' && before?.stage !== 'YAYINA_HAZIR') out.push({ kind: 'READY', to: { role: 'ADMIN' } });
  return out;
}

// ── Bekleme ve gecikme ──────────────────────────────────────────────────────

/** Bu aşamalarda beklemek normaldir: fikir havuzu, metin havuzu, yayınlanan. */
const RESTING: readonly ContentStage[] = ['FIKIR', 'METIN_HAZIR', 'YAYINLANDI'];

/** Kart ilerlemesi beklenen bir aşamada mı (takıldı uyarısı yalnız burada). */
export function shouldProgress(c: { stage: ContentStage; shoot_date: string | null }, today: string): boolean {
  if (RESTING.includes(c.stage)) return false;
  return !(c.stage === 'CEKIM_PLANLANDI' && c.shoot_date && c.shoot_date >= today);
}

/** Çekim günü geçti, kart hâlâ çekimde bekliyor. */
export const isShootOverdue = (c: { stage: ContentStage; shoot_date: string | null }, today: string): boolean =>
  c.stage === 'CEKIM_PLANLANDI' && Boolean(c.shoot_date) && (c.shoot_date as string) < today;

// ── Seslendirme süresi ──────────────────────────────────────────────────────

/** İçerik Motoru'nun bandıyla aynı hız (motor/engine.constants WORD_TARGETS). */
export const WORDS_PER_MINUTE = 170;

export const countWords = (text: string | null | undefined): number => (text?.trim() ? text.trim().split(/\s+/).length : 0);

/** 170 kelime → "1 dk", 255 → "1 dk 30 sn" */
export function speechDuration(words: number): string {
  const seconds = Math.round((words / WORDS_PER_MINUTE) * 60);
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m === 0) return `${s} sn`;
  return s === 0 ? `${m} dk` : `${m} dk ${s} sn`;
}

// ── Filtre ve sıralama ──────────────────────────────────────────────────────

export interface ContentFilters {
  asama: string; tur: string; cekim: string; format: string; guncellik: string; oncelik: string; ara: string;
}
export const EMPTY_FILTERS: ContentFilters = { asama: '', tur: '', cekim: '', format: '', guncellik: '', oncelik: '', ara: '' };
/** Çekim türü ya da içerik türü henüz seçilmemiş kartları bulmak için. */
export const UNSET = 'YOK';

export interface FilterableCard {
  content_no: number; title: string; stage: ContentStage; shoot_type: ShootType | null; content_type: string | null;
  timeliness: Timeliness | null; priority: Priority; category: string | null; shoot_date: string | null;
  planned_date: string | null; created_at: string;
}

const fold = (s: string) => s.toLocaleLowerCase('tr-TR');

export function matchesFilters(c: FilterableCard, f: ContentFilters): boolean {
  if (f.asama && c.stage !== f.asama) return false;
  if (f.tur && (c.category ?? UNSET) !== f.tur) return false;
  if (f.cekim && (c.shoot_type ?? UNSET) !== f.cekim) return false;
  if (f.format && c.content_type !== f.format) return false;
  if (f.guncellik && c.timeliness !== f.guncellik) return false;
  if (f.oncelik && c.priority !== f.oncelik) return false;
  const q = fold(f.ara.trim());
  return !q || fold(`${contentNo(c.content_no)} ${c.title}`).includes(q);
}

const PRIORITY_RANK: Record<Priority, number> = { ACIL: 0, NORMAL: 1, DUSUK: 2 };
const NO_DATE = '9999-12-31';
const nextDate = (c: FilterableCard) => (c.stage === 'CEKIM_PLANLANDI' ? c.shoot_date : c.planned_date) ?? NO_DATE;

/** Sütun içi sıra: öncelik → yaklaşan tarih (çekimde çekim, diğerlerinde yayın) → eski kart. */
export function compareCards(a: FilterableCard, b: FilterableCard): number {
  return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
    || nextDate(a).localeCompare(nextDate(b))
    || a.created_at.localeCompare(b.created_at);
}

// ── Metin havuzu ────────────────────────────────────────────────────────────

export interface TextPool { total: number; STOK: number; STUDYO: number; HIBRIT: number; unset: number }

/** "Metin hazır"da kaç metin var, çekim türüne göre dağılımı. */
export function textPool(cards: { stage: ContentStage; shoot_type: ShootType | null }[]): TextPool {
  const pool: TextPool = { total: 0, STOK: 0, STUDYO: 0, HIBRIT: 0, unset: 0 };
  for (const c of cards) {
    if (c.stage !== 'METIN_HAZIR') continue;
    pool.total += 1;
    pool[c.shoot_type ?? 'unset'] += 1;
  }
  return pool;
}

// ── Toplu çekim planlama ────────────────────────────────────────────────────

/** Çekimi planlanabilecek hazır metinler: stok görüntülü içerikte çekim yoktur. */
export const canPlanShoot = (c: { stage: ContentStage; shoot_type: ShootType | null }): boolean =>
  c.stage === 'METIN_HAZIR' && c.shoot_type !== 'STOK';

// ── Ücret taslağı ───────────────────────────────────────────────────────────

export interface BillingPlan { work_type: 'VOICE' | 'EDIT'; user_id: string }

/**
 * Yayınlanınca kimlere taslak açılır: kartı taşıyana değil, işi yapana.
 * Ses yalnızca gerçekten yapıldıysa (Tamamlandı) ücretlenir.
 */
export function billingPlan(c: { voice_status: VoiceStatus; voiced_by: string | null; edited_by: string | null }): BillingPlan[] {
  const plan: BillingPlan[] = [];
  if (c.voice_status === 'TAMAMLANDI' && c.voiced_by) plan.push({ work_type: 'VOICE', user_id: c.voiced_by });
  if (c.edited_by) plan.push({ work_type: 'EDIT', user_id: c.edited_by });
  return plan;
}

/** İçerik kartına bağlı ücret kaydı (work_items). */
export interface ContentJob { id: string; user_id: string; work_type: string; status: string }

export type BillingChange =
  | { kind: 'NONE' }
  | { kind: 'OPEN'; job: BillingPlan }
  | { kind: 'REASSIGN'; jobId: string; userId: string }
  | { kind: 'BLOCKED'; reason: string };

/**
 * YAYINLANMIŞ kartta seslendiren/kurgucu düzeltilince ücret kaydına ne olur.
 * Onaylanmış ya da ödenmiş kayda dokunulmaz; kayıt varken kişi boşaltılamaz.
 */
export function billingChange(
  workType: BillingPlan['work_type'],
  before: BillingPlan[],
  after: BillingPlan[],
  jobs: ContentJob[],
): BillingChange {
  const name = workType === 'VOICE' ? 'Seslendirme' : 'Kurgu';
  const was = before.find((p) => p.work_type === workType)?.user_id ?? null;
  const want = after.find((p) => p.work_type === workType)?.user_id ?? null;
  if (was === want) return { kind: 'NONE' };
  const job = jobs.find((j) => j.work_type === workType);
  if (!job) return want ? { kind: 'OPEN', job: { work_type: workType, user_id: want } } : { kind: 'NONE' };
  if (job.user_id === want) return { kind: 'NONE' };
  if (job.status !== 'DRAFT') return { kind: 'BLOCKED', reason: `${name} ücreti onaylanmış ya da ödenmiş; kişi buradan değiştirilemez.` };
  if (!want) return { kind: 'BLOCKED', reason: `${name} için ücret taslağı açık. Önce İş Takibi'nden taslağı sil.` };
  return { kind: 'REASSIGN', jobId: job.id, userId: want };
}

/**
 * Kartın yayın günü = en erken platformun günü. Bazı platformların tarihi
 * girilmemişse eldeki gün daha geriye çekilebilir ama ileri atılmaz.
 */
export function resolvePublishedDate(days: (string | null)[], current: string | null, today: string): string {
  const known = days.filter((d): d is string => Boolean(d)).sort();
  if (known.length === 0) return current ?? today;
  if (known.length < days.length && current && current < known[0]) return current;
  return known[0];
}

// ── Takvim: önümüzdeki haftalar ─────────────────────────────────────────────

/** Takvimde gösterilen hafta sayısı (bu hafta dahil). */
export const CALENDAR_WEEKS = 6;
/** Uzun video formatı: takvimde boş haftası uyarılan tek format. */
export const LONG_FORMAT = 'Video';

export const isLongVideo = (c: { content_type: string | null }): boolean => c.content_type === LONG_FORMAT;

type CalendarCard = { id: string; stage: ContentStage; content_type: string | null; planned_date: string | null; shoot_date: string | null };

export interface CalendarEntry<C> { card: C; date: string; kind: 'YAYIN' | 'CEKIM' }
export interface CalendarWeek<C> {
  start: string;
  end: string;
  entries: CalendarEntry<C>[];
  /** Bu hafta yayına çıkacak uzun video var mı. */
  hasLong: boolean;
}

/**
 * Bu haftadan başlayıp CALENDAR_WEEKS hafta: her haftada yayın tarihi ve çekim
 * günü o haftaya düşen kartlar, tarih sırasıyla. Yayınlanmış kart yayın olarak
 * yalnız kendi haftasında görünür, çekimi gösterilmez.
 */
export function calendarWeeks<C extends CalendarCard>(cards: C[], today: string, weeks = CALENDAR_WEEKS): CalendarWeek<C>[] {
  const first = weekStartOf(today);
  return Array.from({ length: weeks }, (_, i) => {
    const start = addDaysISO(first, i * 7);
    const end = addDaysISO(start, 6);
    const inWeek = (d: string | null): d is string => Boolean(d) && (d as string) >= start && (d as string) <= end;
    const entries: CalendarEntry<C>[] = [];
    for (const card of cards) {
      if (inWeek(card.planned_date)) entries.push({ card, date: card.planned_date, kind: 'YAYIN' });
      if (card.stage === 'CEKIM_PLANLANDI' && inWeek(card.shoot_date)) entries.push({ card, date: card.shoot_date, kind: 'CEKIM' });
    }
    entries.sort((a, b) => a.date.localeCompare(b.date) || (a.kind === b.kind ? 0 : a.kind === 'CEKIM' ? -1 : 1));
    return { start, end, entries, hasLong: entries.some((e) => e.kind === 'YAYIN' && isLongVideo(e.card)) };
  });
}

/** Yolda olan ama yayın tarihi verilmemiş uzun videolar: takvime yerleştirilmeyi bekler. */
export const unscheduledLong = <C extends CalendarCard>(cards: C[]): C[] =>
  cards.filter((c) => isLongVideo(c) && !c.planned_date && c.stage !== 'YAYINLANDI');
