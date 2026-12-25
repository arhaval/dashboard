/**
 * Yapıştırılan tweet bağlantısı. Saf katman; testi `scripts/check-news-match.ts`.
 *
 * Tweet'ler panele yalnız gece geliyor. Gündüz bağlanan tweet'in saati
 * kimliğinden, metni X'in herkese açık gömme ucundan (oEmbed) alınır;
 * görüntülenmesini gece gelen yükleme doldurur.
 */

import { z } from 'zod';

/** Yalnız kendi hesabımızın tweet'i bağlanır. */
export const X_HANDLE = 'arhavalcom';
/** X kimliğinin başlangıç anı; kimliğin üst bitleri bu andan beri geçen milisaniyedir. */
const X_EPOCH_MS = BigInt('1288834974657');
const TIME_SHIFT = BigInt(22);

/** x.com, twitter.com ve telefonun paylaş bağlantısı (?s=…); değilse null. */
export function tweetIdOf(url: string): string | null {
  return url.match(/(?:^|[/.\s])(?:x|twitter)\.com\/(?:\w+|i\/web)\/status(?:es)?\/(\d{10,20})/i)?.[1] ?? null;
}

export function postedAtOf(tweetId: string): string {
  return new Date(Number((BigInt(tweetId) >> TIME_SHIFT) + X_EPOCH_MS)).toISOString();
}

export const embedUrl = (tweetId: string): string =>
  `https://publish.x.com/oembed?omit_script=1&dnt=true&url=${encodeURIComponent(`https://twitter.com/${X_HANDLE}/status/${tweetId}`)}`;

const embedSchema = z.object({ author_url: z.string(), html: z.string() });

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', '#39': '\'' };
const MEDIA_LINK = /\s*pic\.(?:twitter|x)\.com\/\w+\s*$/;

/** oEmbed cevabından hesap, metin ve medyası olup olmadığı. Biçim tutmazsa null. */
export function parseEmbed(body: unknown): { handle: string; text: string; hasMedia: boolean } | null {
  const parsed = embedSchema.safeParse(body);
  const paragraph = parsed.data?.html.match(/<p[^>]*>([\s\S]*?)<\/p>/)?.[1];
  if (!parsed.success || paragraph == null) return null;
  const text = paragraph
    .replace(/<br\s*\/?>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#39|\w+);/g, (whole, name: string) => ENTITIES[name] ?? whole);
  return {
    handle: parsed.data.author_url.split('/').pop()?.toLowerCase() ?? '',
    text: text.replace(MEDIA_LINK, '').trim(),
    hasMedia: MEDIA_LINK.test(text),
  };
}
