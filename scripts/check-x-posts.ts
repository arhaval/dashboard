/**
 * Tweet bazında X verisinin saf katmanı.
 *
 *   pnpm exec tsx scripts/check-x-posts.ts
 *
 * Veritabanına dokunmaz. İki kural en kritik:
 *   1. null / eksik alan MEVCUT DEĞERİ EZMEZ. Grok link_clicks ve
 *      profile_clicks'i her gece null gönderiyor; ezilseydi elle girilmiş
 *      değer her gece sessizce silinirdi.
 *   2. Aynı tweet bir pakette iki kez gelirse tek satıra inmeli. Postgres tek
 *      deyimde aynı anahtara iki kez yazmayı reddeder; süzülmezse paketin
 *      TAMAMI düşer, tek tweet yüzünden o gecenin verisi gelmez.
 */

import {
  MAX_TWEETS,
  MEDIA_TYPES,
  POST_TYPES,
  X_POST_COUNTERS,
  batchSchema,
  dedupeByTweetId,
  futureWarnings,
  presentCounters,
  tweetSchema,
  type TweetInput,
} from '../src/lib/ingest/x-posts';

let passed = 0;
const failures: string[] = [];

function check(name: string, condition: boolean, detail?: unknown) {
  if (condition) { passed += 1; return; }
  failures.push(detail === undefined ? name : `${name} — beklenmeyen: ${JSON.stringify(detail)}`);
}
function eq(name: string, actual: unknown, expected: unknown) {
  check(name, JSON.stringify(actual) === JSON.stringify(expected), actual);
}

/** Grok'un gönderdiği biçimde geçerli bir tweet. */
function tweet(over: Record<string, unknown> = {}) {
  return {
    tweet_id: '1870000000000000001',
    tweet_url: 'https://x.com/arhavalcom/status/1870000000000000001',
    text: 'XANTARES bu maçta 4 kill aldı.',
    posted_at: '2026-12-18T18:30:00Z',
    post_type: 'normal',
    is_thread: false,
    has_media: true,
    media_type: 'video',
    impressions: 42000,
    likes: 800,
    replies: 20,
    reposts: 11,
    quotes: 3,
    bookmarks: 55,
    link_clicks: null,
    profile_clicks: null,
    ...over,
  };
}

// ── 1. Şema: geçerli tweet kabul edilir ─────────────────────────────────────

const ok = tweetSchema.safeParse(tweet());
check('geçerli tweet kabul edilir', ok.success, ok.success ? undefined : ok.error.issues);

check('eksik sayaç serbest', tweetSchema.safeParse({
  tweet_id: '1', tweet_url: 'https://x.com/a/status/1', text: 'x',
  posted_at: '2026-12-18T18:30:00Z', post_type: 'reply',
}).success);

const varsayilan = tweetSchema.parse({
  tweet_id: '1', tweet_url: 'https://x.com/a/status/1', text: 'x',
  posted_at: '2026-12-18T18:30:00Z', post_type: 'reply',
});
eq('is_thread varsayılanı', varsayilan.is_thread, false);
eq('has_media varsayılanı', varsayilan.has_media, false);
eq('media_type varsayılanı', varsayilan.media_type, 'none');

// ── 2. Şema: bozuk veri reddedilir ──────────────────────────────────────────

check('boş tweet_id reddedilir', !tweetSchema.safeParse(tweet({ tweet_id: '' })).success);
check('geçersiz tweet_url reddedilir', !tweetSchema.safeParse(tweet({ tweet_url: 'abc' })).success);
check('boş text reddedilir', !tweetSchema.safeParse(tweet({ text: '' })).success);
check('bozuk posted_at reddedilir', !tweetSchema.safeParse(tweet({ posted_at: 'dun' })).success);
check('bilinmeyen post_type reddedilir', !tweetSchema.safeParse(tweet({ post_type: 'retweet' })).success);
check('bilinmeyen media_type reddedilir', !tweetSchema.safeParse(tweet({ media_type: 'gif' })).success);
check('negatif sayaç reddedilir', !tweetSchema.safeParse(tweet({ likes: -1 })).success);
check('ondalık sayaç reddedilir', !tweetSchema.safeParse(tweet({ likes: 1.5 })).success);

// Uzun tweet: X 280'i aşan metne izin veriyor, şema da vermeli.
check('uzun metin kabul edilir', tweetSchema.safeParse(tweet({ text: 'a'.repeat(5000) })).success);

// ── 3. Paket sınırı ─────────────────────────────────────────────────────────

eq('paket sınırı', MAX_TWEETS, 200);
check('boş paket reddedilir', !batchSchema.safeParse({ tweets: [] }).success);
check('tweets alanı zorunlu', !batchSchema.safeParse({}).success);

const tamPaket = { tweets: Array.from({ length: MAX_TWEETS }, (_, i) => tweet({ tweet_id: `id${i}` })) };
check('sınırdaki paket kabul edilir', batchSchema.safeParse(tamPaket).success);

const tasanPaket = { tweets: Array.from({ length: MAX_TWEETS + 1 }, (_, i) => tweet({ tweet_id: `id${i}` })) };
check('sınırı aşan paket reddedilir', !batchSchema.safeParse(tasanPaket).success);

// ── 4. EN KRİTİK: null mevcut değeri ezmez ──────────────────────────────────

const yazilacak = presentCounters({
  impressions: 42000, likes: 800, link_clicks: null, profile_clicks: null,
});
check('null alan yazılmaz: link_clicks', !('link_clicks' in yazilacak), yazilacak);
check('null alan yazılmaz: profile_clicks', !('profile_clicks' in yazilacak), yazilacak);
check('eksik alan yazılmaz: bookmarks', !('bookmarks' in yazilacak), yazilacak);
eq('dolu alan yazılır', yazilacak.impressions, 42000);

// Sıfır bir değerdir, yokluk değil: "bu tweet hiç beğeni almadı" yazılmalı.
const sifirli = presentCounters({ likes: 0 });
eq('sıfır yazılır', sifirli.likes, 0);
check('sıfır atlanmaz', 'likes' in sifirli, sifirli);

eq('hepsi boşsa hiçbir şey yazılmaz', presentCounters({}), {});

// ── 5. Aynı tweet iki kez gelirse tek satır, sonuncusu kazanır ──────────────

const mukerrer = [
  tweet({ tweet_id: 'A', likes: 10 }),
  tweet({ tweet_id: 'B', likes: 20 }),
  tweet({ tweet_id: 'A', likes: 99 }),
] as unknown as TweetInput[];

const tekil = dedupeByTweetId(mukerrer);
eq('mükerrer süzülür', tekil.length, 2);
eq('sonuncusu kazanır', tekil.find((t) => t.tweet_id === 'A')?.likes, 99);
eq('diğeri korunur', tekil.find((t) => t.tweet_id === 'B')?.likes, 20);
eq('mükerrersiz paket değişmez', dedupeByTweetId([tweet({ tweet_id: 'A' })] as unknown as TweetInput[]).length, 1);

// ── 6. Gelecek tarihli tweet uyarı verir ama engellemez ─────────────────────

const simdi = Date.parse('2026-12-20T12:00:00Z');
eq('geçmiş tweet uyarmaz',
  futureWarnings([tweet({ posted_at: '2026-12-19T12:00:00Z' })] as unknown as TweetInput[], simdi), []);
eq('bir saat içi uyarmaz',
  futureWarnings([tweet({ posted_at: '2026-12-20T12:30:00Z' })] as unknown as TweetInput[], simdi), []);
check('gelecek tarih uyarır',
  futureWarnings([tweet({ posted_at: '2026-12-25T12:00:00Z' })] as unknown as TweetInput[], simdi).length === 1);

// ── 7. Alan listesi Grok'un verdiğiyle aynı kalmalı ─────────────────────────

eq('sayaç listesi', [...X_POST_COUNTERS], [
  'impressions', 'likes', 'replies', 'reposts', 'quotes', 'bookmarks',
  'link_clicks', 'profile_clicks',
]);
eq('tweet türleri', [...POST_TYPES], ['normal', 'reply', 'quote']);
eq('medya türleri', [...MEDIA_TYPES], ['none', 'photo', 'video', 'animated_gif']);

// ── Sonuç ───────────────────────────────────────────────────────────────────

console.log(`\n${passed} kontrol geçti.`);
if (failures.length > 0) {
  console.error(`\n${failures.length} kontrol BAŞARISIZ:`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('Tümü başarılı ✓');
