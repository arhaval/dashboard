/**
 * İçerik Stüdyosu'na dışarıdan gelen video önerisinin sözleşmesi ve tekrar
 * kontrolü. Saf katman: sorgu yapmaz, testi `scripts/check-video-ingest.ts`.
 *
 * Tekrar kontrolü iki kademeli:
 *   1. `dedupeKey` — aynı BAŞLIK + FORMAT ikinci kez gelirse veritabanı
 *      reddeder (Grok'un aynı gece iki kez denemesi hata değil, kopya).
 *   2. `duplicateOf` — başlık, kaynak, olay ve format birlikte bakılır.
 *      AYNI KAYNAK farklı bir açıyla gelebilir: kaynak eşleşmesi tek başına
 *      engellemez, metinlerin de örtüşmesi gerekir.
 */

import { z } from 'zod';
import { buildWeights, matchWords, type WordWeight } from '@/lib/news-match';

export const VIDEO_FORMATS = ['REELS', 'SHORTS', 'YOUTUBE_LONG'] as const;
export type VideoFormat = (typeof VIDEO_FORMATS)[number];

/** Panelin içerik türü kodlarıyla aynı (content-board KIND_OPTIONS). */
export const VIDEO_CATEGORIES = [
  'HIKAYE', 'HABER', 'ANALIZ', 'BELGESEL', 'BILGI', 'YORUM_TARTISMA', 'EGLENCE', 'DIGER',
] as const;

export const VERIFICATIONS = ['DOGRULANDI', 'KISMEN', 'DOGRULANMADI'] as const;
export const DIFFICULTIES = ['DUSUK', 'ORTA', 'YUKSEK'] as const;
export const TIMELINESS = ['ANLIK', 'BU_HAFTA', 'ZAMANSIZ'] as const;

/** Bir öneride en çok bu kadar bağlantı/zaman kodu; gerisi gürültü. */
const MAX_LINKS = 20;
const MAX_TIMECODES = 40;

const url = z.url().max(500);
const metin = (max: number) => z.string().trim().min(1).max(max);

const timecodeSchema = z.object({
  url: url.optional(),
  /** "44:30" ya da "1:02:15". */
  at: z.string().trim().regex(/^\d{1,2}:\d{2}(:\d{2})?$/, 'Zaman kodu ss:dd ya da s:dd:ss olmalı'),
  note: z.string().trim().max(200).optional(),
});

export const videoIdeaSchema = z.object({
  title: metin(300),
  format: z.enum(VIDEO_FORMATS),
  category: z.enum(VIDEO_CATEGORIES).optional(),

  summary: metin(4000).optional(),
  hook: metin(500).optional(),
  story_flow: metin(6000).optional(),
  research_notes: metin(6000).optional(),

  // En az bir kaynak zorunlu: kaynaksız öneri çekilebilir bir video değil.
  source_urls: z.array(url).min(1).max(MAX_LINKS),
  footage_urls: z.array(url).max(MAX_LINKS).optional(),
  footage_timecodes: z.array(timecodeSchema).max(MAX_TIMECODES).optional(),

  verification: z.enum(VERIFICATIONS).optional(),
  turkish_link: metin(1000).optional(),
  why_watch: metin(2000).optional(),

  est_seconds_min: z.number().int().positive().max(7200).optional(),
  est_seconds_max: z.number().int().positive().max(7200).optional(),
  difficulty: z.enum(DIFFICULTIES).optional(),
  timeliness: z.enum(TIMELINESS).optional(),
  expires_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),

  players: z.array(metin(80)).max(MAX_LINKS).optional(),
  teams: z.array(metin(80)).max(MAX_LINKS).optional(),
  thumbnail_idea: metin(500).optional(),

  /** Aynı araştırmanın ikinci formatı: ilk kaydın research_key'i. */
  research_key: z.uuid().optional(),
}).refine(
  (v) => v.est_seconds_min == null || v.est_seconds_max == null || v.est_seconds_min <= v.est_seconds_max,
  { message: 'est_seconds_min, est_seconds_max değerinden büyük olamaz' }
);

export type VideoIdeaInput = z.infer<typeof videoIdeaSchema>;

/** Türkçe küçült, noktalamayı at, boşlukları tekle. */
function sadelestir(text: string): string {
  return text
    .toLocaleLowerCase('tr')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Veritabanının reddedeceği tekillik anahtarı: aynı başlık + aynı format.
 *
 * Başlıktaki format etiketi ("[REELS] ...") anahtarın dışında bırakılır;
 * aynı konu etiketsiz gelince ikinci kayıt açılmasın.
 */
export function dedupeKey(title: string, format: VideoFormat): string {
  const govde = sadelestir(title.replace(/^\s*\[[^\]]{1,24}\]\s*/, ''));
  return `${format}|${govde}`;
}

/** `part` ağırlığının ne kadarı `whole` içinde geçiyor, 0–1. */
function covered(part: Set<string>, whole: Set<string>, weight: WordWeight): number {
  let all = 0;
  let shared = 0;
  for (const w of part) {
    all += weight(w);
    if (whole.has(w)) shared += weight(w);
  }
  return all > 0 ? shared / all : 0;
}

export interface ExistingIdea {
  id: string;
  title: string;
  format: VideoFormat;
  /** Özet + açılış + akış: olayın kendisi. */
  body: string;
  sourceUrls: string[];
}

/** Aynı kaynaktan gelen öneride metinler bu kadar örtüşüyorsa aynı açıdır. */
export const SAME_SOURCE_MIN = 0.35;
/** Kaynak başka olsa bile bu kadar örtüşme aynı olayı anlatıyor demektir. */
export const SAME_STORY_MIN = 0.6;
/** Başlıklar da örtüşmeli; yoksa aynı turnuvadan iki ayrı olay kopya sayılırdı. */
const TITLE_MIN = 0.45;

export type DuplicateReason = 'ayni_kaynak_ayni_aci' | 'ayni_olay';

export interface DuplicateHit {
  id: string;
  reason: DuplicateReason;
}

/**
 * Gelen öneri eskilerden birinin tekrarı mı.
 *
 * Yalnız AYNI FORMAT karşılaştırılır: bir konunun Reels'i ile uzun videosu
 * bilerek iki ayrı kayıttır (`research_key` ikisini bağlar).
 */
export function duplicateOf(
  fresh: Omit<ExistingIdea, 'id'>,
  earlier: ExistingIdea[],
  weight: WordWeight = buildWeights([fresh.body, ...earlier.map((e) => e.body)])
): DuplicateHit | null {
  const sameFormat = earlier.filter((e) => e.format === fresh.format);
  const mine = {
    title: new Set(matchWords(fresh.title)),
    all: new Set(matchWords(`${fresh.title}\n${fresh.body}`)),
  };
  const kaynak = new Set(fresh.sourceUrls.map((u) => u.trim().toLowerCase()));

  for (const e of sameFormat) {
    const theirs = { title: new Set(matchWords(e.title)), all: new Set(matchWords(`${e.title}\n${e.body}`)) };
    const title = Math.min(covered(mine.title, theirs.all, weight), covered(theirs.title, mine.all, weight));
    const body = Math.min(covered(mine.all, theirs.all, weight), covered(theirs.all, mine.all, weight));
    if (title < TITLE_MIN) continue;

    const ortakKaynak = e.sourceUrls.some((u) => kaynak.has(u.trim().toLowerCase()));
    if (ortakKaynak && body >= SAME_SOURCE_MIN) return { id: e.id, reason: 'ayni_kaynak_ayni_aci' };
    if (body >= SAME_STORY_MIN) return { id: e.id, reason: 'ayni_olay' };
  }
  return null;
}

/**
 * Kaydı engellemeyen ama eksik bırakan alanlar. Öneri yine de düşer: eksik
 * bir öneri, kaybolan bir öneriden iyidir. Uyarılar yanıtta Grok'a döner.
 */
export function ideaWarnings(input: VideoIdeaInput): string[] {
  const out: string[] = [];
  if (!input.hook) out.push('hook yok: ilk 3 saniye yazılmadan çekime girmez');
  if (!input.summary) out.push('summary yok');
  if (!input.verification) out.push('verification yok: kaynak teyit durumu belirtilmedi');
  if (!input.footage_urls?.length) out.push('footage_urls yok: görüntü bulunmadan çekilemez');
  if (input.footage_urls?.length && !input.footage_timecodes?.length) {
    out.push('footage_timecodes yok: görüntünün neresi kullanılacak belirsiz');
  }
  if (!input.why_watch) out.push('why_watch yok');
  if (input.verification === 'DOGRULANMADI') out.push('kaynak DOĞRULANMADI: masaya düşer ama çekilmeden önce teyit şart');
  return out;
}

/**
 * Veritabanı satırı. Gönderilmeyen alan YAZILMAZ (undefined), böylece bir
 * güncelleme mevcut değeri sessizce silmez. Dizi alanları boş gelirse de
 * yazılmaz: "alan yok" ile "boş liste" aynı şey değil.
 */
export function rowFields(input: VideoIdeaInput): Record<string, unknown> {
  const row: Record<string, unknown> = {
    title: input.title,
    format: input.format,
    source_urls: input.source_urls,
    payload_key: dedupeKey(input.title, input.format),
  };
  const kopyala = <K extends keyof VideoIdeaInput>(...keys: K[]) => {
    for (const k of keys) if (input[k] !== undefined) row[k as string] = input[k];
  };
  kopyala(
    'category', 'summary', 'hook', 'story_flow', 'research_notes', 'footage_urls',
    'footage_timecodes', 'verification', 'turkish_link', 'why_watch', 'est_seconds_min',
    'est_seconds_max', 'difficulty', 'timeliness', 'expires_on', 'players', 'teams',
    'thumbnail_idea', 'research_key'
  );
  return row;
}

/** Tekrar kontrolünün okuyacağı gövde: olayın kendisi. */
export const bodyOf = (i: { summary?: string | null; hook?: string | null; story_flow?: string | null }): string =>
  [i.summary, i.hook, i.story_flow].filter(Boolean).join('\n');
