/** Haber ↔ tweet eşleşmesi (`src/lib/news-match.ts`). Metinler canlı veriden; veritabanına dokunmaz. */

import { parseEmbed, postedAtOf, tweetIdOf } from '../src/lib/x-link';
import { deskDays } from '../src/lib/news-wire';
import { freshRow, recentSchema } from '../src/lib/ingest/x-posts';
import { buildWeights, copyOf, isDraftText, linkImpact, matchTweet, matchWords, type MatchNews } from '../src/lib/news-match';

let passed = 0;
const failures: string[] = [];
function eq(name: string, actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) passed += 1;
  else failures.push(`${name} — beklenmeyen: ${JSON.stringify(actual)}`);
}

const news = (id: string, createdAt: string, title: string, draftTweet: string | null = null, summary = ''): MatchNews =>
  ({ id, createdAt, title, body: `${summary}\n${draftTweet ?? ''}`, draftTweet });

const CACHE = 'Yıllarca dönmesi beklenen Cache, Premier\'de yine son sırada. Leetify\'ın 3,8 milyon maçlık verisinde Cache %10,84 ile 7 harita arasında sonuncu oldu.';
const LIST = [
  news('cache', '2026-12-21T21:10:00Z', 'Cache, Kasım 2026\'da CS2 Premier\'in en az oynanan haritası oldu', CACHE),
  news('mo0n', '2026-12-23T16:18:00Z', 'mo0N, Aurora transfer iddialarını yalanladı'),
  news('dem0n', '2026-12-23T16:08:00Z', 'FUT oyuncusu dem0n, HLTV Top 20 2026 listesinde 20. oldu'),
];
const TWEETS = [
  CACHE,
  'Aurora ile adı anılan mo0N, kendisine herhangi bir teklif yapılmadığını ve transfer iddialarının gerçeği yansıtmadığını açıkladı.',
  'HLTV Top 19: YEKINDAR Major şampiyonu FURIA\'nın rifler oyuncusu YEKINDAR listeye 19. sıradan giriş yaptı.',
  'Yeni yıla özel 15 takipçimize forma hediye ediyoruz 3x FUT 3x BBL 3x Eternal Fire',
  // Sık geçen kelimeler hafif kalsın diye sıradan tweet'ler.
  ...Array.from({ length: 30 }, (_, i) => `HLTV Top 20 listesi 2026 Aurora FUT oyuncusu oldu maç ${i}`),
];
const weight = buildWeights(TWEETS);
const match = (text: string, postedAt: string) => matchTweet({ text, postedAt }, LIST, weight);

eq('kelimeler: ek ve adres düşer', matchWords('Aurora\'nın mo0N https://t.co/x 1.21 ve'), ['aurora', 'mo0n', '1.21']);
eq('Grok metni', (({ newsId, link }) => ({ newsId, link }))(match(CACHE, '2026-12-21T21:11:00Z')!), { newsId: 'cache', link: 'draft' });
eq('kendi sözümüz', match(TWEETS[1], '2026-12-23T16:19:00Z')?.newsId, 'mo0n');
eq('kendi sözümüz: tür', match(TWEETS[1], '2026-12-23T16:19:00Z')?.link, 'story');
eq('benzer liste haberi eşleşmez', match(TWEETS[2], '2026-12-24T16:02:00Z'), null);
eq('aynı kalıp, başka oyuncu eşleşmez', matchTweet(
  { text: 'HLTV Top 18: xertioN MOUZ\'un rifler oyuncusu, HLTV Top 20 listesine 18. sıradan giriş yaptı.', postedAt: '2026-12-25T16:01:00Z' },
  [news('soz', '2026-12-25T15:00:00Z', 'FUT oyuncusu dem0n: HLTV Top 20\'ye girmeyi beklemiyordum', null, 'dem0n, listeye 20. sıradan giriş yaptı.')], weight), null);
eq('çekiliş eşleşmez', match(TWEETS[3], '2026-12-23T18:00:00Z'), null);
eq('süre dışı eşleşmez', match(CACHE, '2026-12-25T21:11:00Z'), null);
eq('haberden az önce atılan eşleşir', match(CACHE, '2026-12-21T19:11:00Z')?.newsId, 'cache');
eq('çok önce atılan eşleşmez', match(CACHE, '2026-12-21T10:00:00Z'), null);
eq('taslak yoksa Grok metni değil', isDraftText(CACHE, null), false);

const t = (posted_at: string, impressions: number, news_match: string | null, post_type = 'normal') => ({ posted_at, impressions, news_match, post_type });
eq('etki: gruplar, yanıt ve eski tweet girmez', linkImpact([
  t('2026-12-21T10:00:00Z', 100, 'draft'), t('2026-12-21T10:00:00Z', 300, 'draft'), t('2026-12-21T10:00:00Z', 50, 'manual'),
  t('2026-12-21T10:00:00Z', 10, null), t('2026-12-21T10:00:00Z', 20, 'rejected'),
  t('2026-12-21T10:00:00Z', 9999, null, 'reply'), t('2026-11-01T10:00:00Z', 9999, null),
], '2026-12-19T22:00:00Z').map((g) => [g.key, g.count, g.medianViews]), [['draft', 2, 200], ['story', 1, 50], ['other', 2, 15]]);
eq('etki: haber yoksa boş', linkImpact([t('2026-12-21T10:00:00Z', 1, null)], null).map((g) => g.count), [0, 0, 0]);

// ── Aynı haberin kopyası ──
const story = (id: string, createdAt: string, title: string, summary: string, rumour = false) => ({ ...news(id, createdAt, title, null, summary), rumour });
const VEDA = story('veda', '2026-12-25T12:29:00Z', 'donk\'tan yedeğe çekilen zont1x\'e veda mesajı', 'donk, Team Spirit\'ten ayrılan zont1x için Telegram kanalında veda mesajı paylaştı: birlikte çok kupa kazandık.');
const VEDA2 = story('veda2', '2026-12-25T16:13:00Z', 'donk\'tan Team Spirit\'ten ayrılan zont1x\'e veda mesajı', 'donk, Telegram kanalında zont1x için veda mesajı paylaştı: birlikte çok kupa kazandık, yolun açık olsun.');
const AYRILIK = story('ayrilik', '2026-12-25T12:07:00Z', 'Team Spirit, zont1x ile yollarını ayırdı', 'Kulüp, oyuncunun yedek kadroya alındığını ve teklifleri dinleyeceğini duyurdu.');
eq('kopya: aynı haber, başka kaynak', copyOf(VEDA2, [AYRILIK, VEDA], weight), 'veda');
eq('kopya: ayrı gelişme kopya değil', copyOf(VEDA, [AYRILIK], weight), null);
eq('kopya: söylenti resmîleşince yeni haberdir', copyOf(VEDA2, [{ ...VEDA, rumour: true }], weight), null);
eq('kopya: iki günden eskisi sayılmaz', copyOf({ ...VEDA2, createdAt: '2026-12-28T12:00:00Z' }, [VEDA], weight), null);
eq('kopya: kendisi değil', copyOf(VEDA, [VEDA], weight), null);

// ── Masanın günü ve gün içi tweet ──
eq('masa günü Türkiye saatiyle', deskDays('2026-12-25'), { from: '2026-12-24T21:00:00.000Z', yesterday: '2026-12-23T21:00:00.000Z' });
const raw = { tweet_id: '1', tweet_url: 'https://x.com/arhavalcom/status/1', text: 'a', posted_at: '2026-12-25T10:00:00Z', post_type: 'normal' as const, impressions: 40, likes: null };
eq('gün içi tweet sayı taşımaz', freshRow(raw), { tweet_id: '1', tweet_url: raw.tweet_url, text: 'a', posted_at: '2026-12-25T10:00:00.000Z', post_type: 'normal', source: 'gunduz' });
eq('gün içi boş liste geçerli', recentSchema.safeParse({ tweets: [] }).success, true);

// ── Yapıştırılan bağlantı ──
const ID = '2136169874154258920';
eq('link: x.com, paylaş linki, twitter, i/web', [`https://x.com/arhavalcom/status/${ID}`, `x.com/arhavalcom/status/${ID}?s=46&t=a_B`, `https://mobile.twitter.com/i/status/${ID}/photo/1`, `https://x.com/i/web/status/${ID}`].map(tweetIdOf), [ID, ID, ID, ID]);
eq('link: tweet değil', ['https://x.com/arhavalcom', 'merhaba', `https://ornek.com/a/status/${ID}`].map(tweetIdOf), [null, null, null]);
eq('saat kimlikten', postedAtOf(ID).slice(0, 19), '2026-12-24T18:39:20');
eq('gömme metni', parseEmbed({ author_url: 'https://x.com/arhavalcom', html: '<blockquote><p lang="tr">A &amp; B<br>• <a href="#">@x</a>&#39;u izle <a href="#">pic.twitter.com/PVQ</a></p>&mdash; x</blockquote>' }),
  { handle: 'arhavalcom', text: 'A & B\n• @x\'u izle', hasMedia: true });
eq('bozuk cevap', parseEmbed({ hata: 1 }), null);

console.log(`\n${passed} kontrol geçti.`);
if (failures.length > 0) {
  console.error(`\n${failures.length} kontrol BAŞARISIZ:`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('Tümü başarılı ✓');
