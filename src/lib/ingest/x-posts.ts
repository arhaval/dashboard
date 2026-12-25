/**
 * Tweet bazında X verisinin kuralları. Saf katman: veritabanı bilmez, uç de
 * istemci de buradan okur.
 *
 * Neden ayrı dosya: "null mevcut değeri ezmez" kuralı ve toplu paketin sınırı
 * tek yerde dursun; uç yalnız çağırsın. Testi: scripts/check-x-posts.ts
 */

import { z } from 'zod';

/** Bir istekte kabul edilen en fazla tweet. Grok bunu aşarsa kendi böler. */
export const MAX_TWEETS = 200;

/** Zamanla artan sayaçlar: her gece yeniden gönderilir, üzerine yazılır. */
export const X_POST_COUNTERS = [
  'impressions',
  'likes',
  'replies',
  'reposts',
  'quotes',
  'bookmarks',
  'link_clicks',
  'profile_clicks',
] as const;

export type XPostCounter = (typeof X_POST_COUNTERS)[number];

/** Saklanan biçim: null yok, ya sayı var ya alan yok. */
export type XPostCounters = Partial<Record<XPostCounter, number>>;
/** Gelen biçim: null ve eksik anahtar serbest, ikisi de "dokunma" demek. */
export type XPostCountersInput = Partial<Record<XPostCounter, number | null>>;

const sayac = z.number().int().nonnegative().nullable().optional();

/**
 * Sayaç alanları listeden üretilir ki liste ile şema ayrışamasın.
 * Cast olmadan Zod anahtarları çıkaramıyor ve TweetInput sayaçsız kalıyor.
 */
const sayacSekli = Object.fromEntries(
  X_POST_COUNTERS.map((k) => [k, sayac])
) as Record<XPostCounter, typeof sayac>;

export const POST_TYPES = ['normal', 'reply', 'quote'] as const;
export const MEDIA_TYPES = ['none', 'photo', 'video', 'animated_gif'] as const;

export const tweetSchema = z.object({
  tweet_id: z.string().min(1, 'tweet_id boş olamaz').max(64),
  tweet_url: z.string().url('tweet_url geçerli bir adres olmalı'),
  // X'in uzun tweet'i 25.000 karaktere kadar çıkabiliyor; sınır onu da alsın.
  text: z.string().min(1, 'text boş olamaz').max(30000),
  posted_at: z
    .string()
    .refine((s) => !Number.isNaN(Date.parse(s)), 'posted_at ISO-8601 olmalı'),
  post_type: z.enum(POST_TYPES),
  // DİKKAT: burada .default() YOK. Varsayılan verilirse "gönderilmedi" ile
  // "false" ayrışmaz ve kısmi gönderim mevcut değeri ezer — video olan bir
  // tweet, medyasız gönderilen bir güncellemede 'none'a düşer. Yeni satırın
  // varsayılanını veritabanı sütunu veriyor (DEFAULT FALSE / 'none').
  is_thread: z.boolean().optional(),
  has_media: z.boolean().optional(),
  media_type: z.enum(MEDIA_TYPES).optional(),
  ...sayacSekli,
});

export const batchSchema = z.object({
  tweets: z
    .array(tweetSchema)
    .min(1, 'tweets boş olamaz')
    .max(MAX_TWEETS, `Bir istekte en fazla ${MAX_TWEETS} tweet gönderilebilir`),
});

/** Saat başı gelen günün tweet'leri; o saatte hiç atılmamış olabilir. */
export const recentSchema = z.object({ tweets: z.array(tweetSchema).max(MAX_TWEETS) });

export type TweetInput = z.infer<typeof tweetSchema>;

/**
 * Gelen sayaçlardan YAZILACAK olanları süzer.
 *
 * null ya da eksik alan "bu alana dokunma" demek: Grok link_clicks ve
 * profile_clicks'i null gönderiyor (X genel API'si vermiyor). Bunlar
 * üzerine yazılsaydı elle girilmiş ya da başka kaynaktan gelmiş değer
 * her gece silinirdi.
 */
export function presentCounters(input: XPostCountersInput): XPostCounters {
  const out: XPostCounters = {};
  for (const key of X_POST_COUNTERS) {
    const value = input[key];
    if (value === null || value === undefined) continue;
    out[key] = value;
  }
  return out;
}

/**
 * Bir tweet'in veritabanına yazılacak alanları.
 *
 * Gönderilmeyen alan sonuçta HİÇ yer almaz, böylece upsert mevcut değeri
 * korur. Zorunlu alanlar (kimlik, metin, tarih, tür) her gönderimde geldiği
 * için hep yazılır; geri kalanı varsa yazılır.
 */
export function rowFields(t: TweetInput): Record<string, unknown> {
  const row: Record<string, unknown> = {
    tweet_id: t.tweet_id,
    tweet_url: t.tweet_url,
    text: t.text,
    posted_at: new Date(t.posted_at).toISOString(),
    post_type: t.post_type,
    ...presentCounters(t),
  };
  if (t.is_thread !== undefined) row.is_thread = t.is_thread;
  if (t.has_media !== undefined) row.has_media = t.has_media;
  if (t.media_type !== undefined) row.media_type = t.media_type;
  return row;
}

/**
 * Gün içinde gelen tweet'in satırı. Sayaç yazılmaz: yarım günlük sayı ölçülmüş
 * gibi görünürdü. `source` gece yüklemesinden ayrıdır, "son ölçüm"ü oynatmaz.
 */
export function freshRow(t: TweetInput): Record<string, unknown> {
  const row = { ...rowFields(t), source: 'gunduz' };
  return Object.fromEntries(Object.entries(row).filter(([key]) => !(X_POST_COUNTERS as readonly string[]).includes(key)));
}

/**
 * Aynı tweet iki kez gelirse sonuncusu kazanır.
 *
 * Grok her gece son 14 günü gönderiyor ve paketi kendi bölüyor; aynı tweet'in
 * tek pakette iki kez düşmesi mümkün. Veritabanı tek deyimde aynı anahtara iki
 * kez yazmayı reddeder ("ON CONFLICT DO UPDATE command cannot affect row a
 * second time"), yani bu süzme olmadan paketin tamamı düşerdi.
 */
export function dedupeByTweetId(tweets: TweetInput[]): TweetInput[] {
  const byId = new Map<string, TweetInput>();
  for (const t of tweets) byId.set(t.tweet_id, t);
  return [...byId.values()];
}

/** Gelecek tarihli tweet: saat dilimi karışmış demektir, yazılır ama söylenir. */
export function futureWarnings(tweets: TweetInput[], now = Date.now()): string[] {
  // Bir saatlik pay: Grok'un saati panelinkinden birkaç dakika sapabilir.
  const limit = now + 60 * 60 * 1000;
  const future = tweets.filter((t) => Date.parse(t.posted_at) > limit);
  if (future.length === 0) return [];
  return [
    `${future.length} tweet gelecek tarihli (ilki ${future[0].tweet_id}); saat dilimi karışmış olabilir`,
  ];
}
