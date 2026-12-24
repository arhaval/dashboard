/**
 * X Masası'nın hesabı.
 *
 *   pnpm exec tsx scripts/check-x-desk.ts
 *
 * Veritabanına dokunmaz. Kritik kurallar:
 *   1. Gün sınırı TÜRKİYE saatiyle. posted_at UTC duruyor; gece 01:00'de
 *      atılan tweet UTC'de düne düşer, panelde bugüne yazılmalı.
 *   2. Kat TÜR İÇİNDE hesaplanır. Yanıt tweet'i normal tweet'in onda biri
 *      kadar gösterim alıyor; tek havuzda her yanıt "tutmadı" çıkardı.
 *   3. Az veriyle grup sonucu üretilmez — 3 tweet'ten "bu konu tutuyor"
 *      çıkarmak gürültüyü bilgi diye sunmaktır.
 */

import {
  FAILS_RATIO,
  HIT_RATIO,
  MIN_GROUP,
  SETTLE_HOURS,
  WORKS_RATIO,
  bestTweet,
  MIN_DAY_ELAPSED,
  dayElapsed,
  dayVerdict,
  measuredDay,
  daySummary,
  engagementOf,
  inDayRange,
  scoreTweets,
  settledTweets,
  mostViewedTweet,
  topTopicsByViews,
  topicSections,
  topTweets,
  xGroups,
  giveawayNotes,
  isGiveaway,
  type TweetRow,
} from '../src/lib/x-desk';

let passed = 0;
const failures: string[] = [];

function check(name: string, condition: boolean, detail?: unknown) {
  if (condition) { passed += 1; return; }
  failures.push(detail === undefined ? name : `${name} — beklenmeyen: ${JSON.stringify(detail)}`);
}
function eq(name: string, actual: unknown, expected: unknown) {
  check(name, JSON.stringify(actual) === JSON.stringify(expected), actual);
}
function near(name: string, actual: number, expected: number, tol = 1e-9) {
  check(name, Math.abs(actual - expected) <= tol, actual);
}

const SIMDI = Date.parse('2026-12-20T12:00:00Z');
let sayac = 0;

function tw(over: Partial<TweetRow> = {}): TweetRow {
  sayac += 1;
  return {
    tweet_id: `t${sayac}`,
    tweet_url: `https://x.com/arhavalcom/status/${sayac}`,
    text: 'sıradan tweet',
    // Varsayılan: oturmuş (48 saatten eski) ve pencere içinde.
    posted_at: '2026-12-10T12:00:00Z',
    post_type: 'normal',
    is_thread: false,
    has_media: false,
    media_type: 'none',
    impressions: 1000,
    likes: 10, replies: 2, reposts: 1, quotes: 0, bookmarks: 3,
    ...over,
  };
}

// ── 1. Etkileşim toplamı ────────────────────────────────────────────────────

eq('etkileşim toplanır', engagementOf(tw()), 16);
eq('null sayaç sıfır sayılır',
  engagementOf(tw({ likes: null, replies: null, reposts: null, quotes: null, bookmarks: null })), 0);

// ── 2. Gün sınırı Türkiye saatiyle ──────────────────────────────────────────
//
// TSİ = UTC+3. 2026-12-19T22:30Z = 2026-12-20 01:30 TR → BUGÜNE sayılmalı.

const geceYarisi = [
  tw({ posted_at: '2026-12-19T22:30:00Z', impressions: 500 }),   // TR 20 Ara 01:30
  tw({ posted_at: '2026-12-19T20:00:00Z', impressions: 700 }),   // TR 19 Ara 23:00
  tw({ posted_at: '2026-12-20T09:00:00Z', impressions: 300 }),   // TR 20 Ara 12:00
];

const bugun = daySummary(geceYarisi, '2026-12-20');
eq('gece 01:30 bugüne sayılır (tweet)', bugun.tweets, 2);
eq('gece 01:30 bugüne sayılır (gösterim)', bugun.impressions, 800);

const dun = daySummary(geceYarisi, '2026-12-19');
eq('UTC akşamı düne kalır', dun.tweets, 1);
eq('dünün gösterimi', dun.impressions, 700);

eq('tweetsiz gün sıfırdır', daySummary(geceYarisi, '2026-12-01'),
  { day: '2026-12-01', tweets: 0, impressions: 0, engagements: 0 });

// ── 3. Oturma süresi ────────────────────────────────────────────────────────

eq('oturma süresi', SETTLE_HOURS, 48);

const yeni = tw({ posted_at: '2026-12-20T06:00:00Z' });   // 6 saatlik
const oturmus = tw({ posted_at: '2026-12-17T12:00:00Z' }); // 3 günlük
const cokEski = tw({ posted_at: '2026-01-01T12:00:00Z' }); // pencere dışı

eq('taze tweet ölçüye girmez', settledTweets([yeni], SIMDI).length, 0);
eq('oturmuş tweet girer', settledTweets([oturmus], SIMDI).length, 1);
eq('pencere dışı girmez', settledTweets([cokEski], SIMDI).length, 0);

// ── 4. EN KRİTİK: kat tür içinde hesaplanır ─────────────────────────────────
//
// Normal tweet'ler 1000 civarı, yanıtlar 100 civarı gösterim alıyor.
// 200 gösterim alan bir YANIT, türünün iki katı → tuttu.
// Aynı 200, normal tweet olsaydı türünün beşte biri → tutmadı.

const turler: TweetRow[] = [
  tw({ post_type: 'normal', impressions: 900 }),
  tw({ post_type: 'normal', impressions: 1000 }),
  tw({ post_type: 'normal', impressions: 1100 }),
  // Tek sayıda olsun ki ortanca tam 100 çıksın (çift sayıda ortadaki ikisinin
  // ortalaması alınır).
  tw({ post_type: 'reply', impressions: 80 }),
  tw({ post_type: 'reply', impressions: 90 }),
  tw({ post_type: 'reply', impressions: 100 }),
  tw({ post_type: 'reply', impressions: 110 }),
  tw({ post_type: 'reply', impressions: 200 }),
];

const puanli = scoreTweets(turler, SIMDI);
const tutanYanit = puanli.find((t) => t.post_type === 'reply' && t.impressions === 200);
near('yanıt kendi türüne göre ölçülür', tutanYanit?.ratio ?? 0, 2);
check('200 gösterimli yanıt tuttu sayılır', (tutanYanit?.ratio ?? 0) >= HIT_RATIO);

const ortaNormal = puanli.find((t) => t.post_type === 'normal' && t.impressions === 1000);
near('normal tweet kendi türüne göre ölçülür', ortaNormal?.ratio ?? 0, 1);

// Gösterimi gelmemiş tweet ölçüye girmez ama listeden düşmez.
const gosterimsiz = scoreTweets([...turler, tw({ impressions: null })], SIMDI);
eq('gösterimsiz tweet listede kalır', gosterimsiz.length, turler.length + 1);
eq('gösterimsiz tweetin katı yok', gosterimsiz.find((t) => t.impressions == null)?.ratio, null);

// ── 5. En çok tutan tek tweet ───────────────────────────────────────────────

eq('en tutan başta', topTweets(puanli, 1)[0]?.impressions, 200);

const hafta = bestTweet(puanli, '2026-12-08', '2026-12-14');
eq('hafta içindeki en iyi', hafta?.impressions, 200);
eq('boş haftada null', bestTweet(puanli, '2026-11-01', '2026-11-07'), null);
eq('aralık süzme', inDayRange(puanli, '2026-12-10', '2026-12-10').length, puanli.length);

// ── 6. Az veriyle grup sonucu üretilmez ─────────────────────────────────────

eq('en az grup boyu', MIN_GROUP, 10);

const azVeri = Array.from({ length: MIN_GROUP - 1 }, () => tw({ post_type: 'quote', impressions: 5000 }));
check('MIN_GROUP altı grup çıkmaz',
  !xGroups(scoreTweets(azVeri, SIMDI)).some((g) => g.key === 'type:quote'));

const yeterliVeri = Array.from({ length: MIN_GROUP }, () => tw({ post_type: 'quote', impressions: 5000 }));
check('MIN_GROUP yeterli',
  xGroups(scoreTweets(yeterliVeri, SIMDI)).some((g) => g.key === 'type:quote'));

// ── 7. Konu grupları ve toplam gösterim ─────────────────────────────────────

const konulu = [
  ...Array.from({ length: MIN_GROUP }, (_, i) =>
    tw({ text: 'XANTARES yine taşıdı', impressions: 4000 + i })),
  ...Array.from({ length: MIN_GROUP }, (_, i) =>
    tw({ text: 'sıradan bir tweet', impressions: 1000 + i })),
];
const konuPuanli = scoreTweets(konulu, SIMDI);
const xantares = xGroups(konuPuanli).find((g) => g.key === 'topic:xantares');
check('konu grubu bulunur', xantares !== undefined);
eq('konu grubu sayısı', xantares?.count, MIN_GROUP);
check('konu toplam gösterim taşır', (xantares?.impressions ?? 0) >= 40000, xantares?.impressions);
check('tutan konu 1.2 katın üstünde', (xantares?.ratio ?? 0) > WORKS_RATIO, xantares?.ratio);

const enCokGoruntulenen = topTopicsByViews(konuPuanli, 5);
check('görüntülenmeye göre konu listesi gelir', enCokGoruntulenen.length >= 1);
check('hepsi konu', enCokGoruntulenen.every((g) => g.kind === 'Konu'));
check('konu grubunu taşır', enCokGoruntulenen.every((g) => g.topicGroup !== undefined));

// Konular türüne ayrılır; boş bölüm gösterilmez.
const bolumler = topicSections(konuPuanli);
check('bölümler gelir', bolumler.length >= 1, bolumler.map((b) => b.label));
check('boş bölüm yok', bolumler.every((b) => b.topics.length > 0));
check('bölümdeki konular o gruba ait',
  bolumler.every((b) => b.topics.every((t) => t.topicGroup === b.group)));
check('XANTARES oyuncu bölümünde',
  bolumler.some((b) => b.group === 'oyuncu' && b.topics.some((t) => t.key === 'topic:xantares')));

// ── 7b. En çok sıçrayan ile en çok ulaşan ayrı sorular ──────────────────────
//
// Canlıda haftanın "en iyisi" bir yanıt çıktı: 7,2 bin gösterim ama
// yanıtların ortancasının 21 katı. Normal tweet'ler daha çok görüntülenmişti.

const sicrayanVsUlasan: TweetRow[] = [
  // Yanıtlar: ortanca 100. Biri 400 alıp 4 kat yapıyor.
  tw({ post_type: 'reply', impressions: 80 }),
  tw({ post_type: 'reply', impressions: 90 }),
  tw({ post_type: 'reply', impressions: 100 }),
  tw({ post_type: 'reply', impressions: 110 }),
  tw({ post_type: 'reply', impressions: 400 }),
  // Normal tweet'ler: ortanca 5000. Biri 6000 alıyor — daha çok kişiye ulaştı
  // ama kendi türünde sıradan.
  tw({ post_type: 'normal', impressions: 4000 }),
  tw({ post_type: 'normal', impressions: 5000 }),
  tw({ post_type: 'normal', impressions: 6000 }),
];
const ikiliPuanli = scoreTweets(sicrayanVsUlasan, SIMDI);
eq('en çok sıçrayan: yanıt', bestTweet(ikiliPuanli, '2026-12-10', '2026-12-10')?.impressions, 400);
eq('en çok ulaşan: normal tweet',
  mostViewedTweet(ikiliPuanli, '2026-12-10', '2026-12-10')?.impressions, 6000);
eq('boş aralıkta ulaşan yok', mostViewedTweet(ikiliPuanli, '2026-11-01', '2026-11-02'), null);

// ── 8. Günün gidişatı ortancaya göre ────────────────────────────────────────
//
// Düne kıyaslamak yanıltıyor: dün tek viral tweet varsa bugün hep kötü görünür.

const normalGunler = [
  { day: '2026-12-15', tweets: 4, impressions: 1000, engagements: 50 },
  { day: '2026-12-16', tweets: 4, impressions: 1000, engagements: 50 },
  { day: '2026-12-17', tweets: 4, impressions: 1000, engagements: 50 },
  { day: '2026-12-18', tweets: 4, impressions: 1000, engagements: 50 },
  { day: '2026-12-19', tweets: 4, impressions: 9000, engagements: 50 }, // viral gün
];

eq('iyi gün',
  dayVerdict({ day: '2026-12-20', tweets: 4, impressions: 3000, engagements: 60 }, normalGunler).verdict,
  'good');
eq('normal gün',
  dayVerdict({ day: '2026-12-20', tweets: 4, impressions: 1000, engagements: 60 }, normalGunler).verdict,
  'normal');
eq('zayıf gün',
  dayVerdict({ day: '2026-12-20', tweets: 4, impressions: 500, engagements: 60 }, normalGunler).verdict,
  'low');

// Viral dün bugünü haksız yere kötü göstermemeli. Ortanca 1000; ortalama
// alınsaydı 2600 olur ve 1100'lük normal bir gün "zayıf" çıkardı.
eq('viral dün bugünü ezmez',
  dayVerdict({ day: '2026-12-20', tweets: 4, impressions: 1100, engagements: 60 }, normalGunler).verdict,
  'normal');

eq('geçmiş yoksa normal',
  dayVerdict({ day: '2026-12-20', tweets: 0, impressions: 0, engagements: 0 }, []).verdict, 'normal');
eq('geçmiş yoksa oran yok',
  dayVerdict({ day: '2026-12-20', tweets: 0, impressions: 0, engagements: 0 }, []).ratio, null);

// ── 8b. Gün başındayken hüküm verilmez ──────────────────────────────────────
//
// Sabah 03:00'te her gün "düşük" görünüyordu: gün henüz yaşanmamıştı.
// Canlıda görüldü (2026-12-20 02:30, ekran "Düşük · normal günün 0×" dedi).

const bos = { day: '2026-12-20', tweets: 0, impressions: 0, engagements: 0 };
eq('ölçülen gün: gece 23:53', measuredDay('2026-12-24T20:53:49+00:00'), '2026-12-24');
eq('ölçülen gün: gece yarısını geçen yükleme', measuredDay('2026-12-20T21:05:00+00:00'), '2026-12-20');
eq('gün başında hüküm yok', dayVerdict(bos, normalGunler, 0.1).verdict, 'pending');
eq('gün başında oran yok', dayVerdict(bos, normalGunler, 0.1).ratio, null);
eq('eşik', MIN_DAY_ELAPSED, 0.25);

// Günün yarısında, normal günün yarısı kadar gösterim → normal seyir.
eq('yarım gün ölçeklenir',
  dayVerdict({ ...bos, impressions: 500 }, normalGunler, 0.5).verdict, 'normal');
// Ölçeklenmeseydi 500/1000 = 0,5 çıkar ve "düşük" denirdi.
eq('yarım gün düşük sayılmaz',
  dayVerdict({ ...bos, impressions: 500 }, normalGunler, 0.5).verdict !== 'low', true);
// Gün sonunda aynı sayı gerçekten düşük.
eq('tam günde aynı sayı düşük',
  dayVerdict({ ...bos, impressions: 500 }, normalGunler, 1).verdict, 'low');

// dayElapsed 0–1 arasında kalmalı.
const oran = dayElapsed(new Date('2026-12-20T09:00:00Z')); // TR 12:00
check('gün ortası yaklaşık yarı', Math.abs(oran - 0.5) < 0.01, oran);

// ── 9. Eşikler "Ne tutuyor?" ile aynı kalmalı ───────────────────────────────

eq('tutan eşiği', WORKS_RATIO, 1.2);
eq('tutmayan eşiği', FAILS_RATIO, 0.8);
eq('hit eşiği', HIT_RATIO, 2);

// ── Çekiliş ─────────────────────────────────────────────────────────────────

const giveawayTweet = (id: string, posted_at: string, text: string, impressions: number, likes = 1, post_type: TweetRow['post_type'] = 'normal') =>
  ({ tweet_id: id, tweet_url: `https://x.com/i/${id}`, posted_at, text, impressions, likes, replies: 1, reposts: 1, post_type, has_media: false, media_type: 'none' }) as unknown as TweetRow;
const giveawayDay = [
  giveawayTweet('1', '2026-12-24T18:39:20Z', 'Yeni yıla özel 15 takipçimize forma hediye ediyoruz 🎁', 1000),
  giveawayTweet('2', '2026-12-24T18:40:07Z', 'İnstagram çekilişi: link', 100, 1, 'reply'),
  giveawayTweet('3', '2026-12-24T16:02:11Z', 'HLTV Top 19: YEKINDAR', 200),
];
eq('çekiliş günü tek not, altındaki yanıt dahil',
  JSON.stringify(giveawayNotes(giveawayDay, '2026-12-20', '2026-12-25').map((n) => [n.day, n.at, n.tweets, n.impressions])),
  JSON.stringify([['2026-12-24', '2026-12-24T18:39:20Z', 2, 1100]]));
eq('payı küçük duyuru not düşülmez',
  giveawayNotes([giveawayDay[0], giveawayTweet('4', '2026-12-24T16:00:00Z', 'Haber', 200, 900)], '2026-12-20', '2026-12-25').length, 0);
eq('"çekilişle değil" çekiliş sayılmaz', isGiveaway({ text: 'Parayla veya çekilişle değil, CS bilgin ile' }), false);
eq('çekiliş kat hesabına girmez',
  scoreTweets(giveawayDay, Date.parse('2026-12-30T00:00:00Z')).map((t) => t.tweet_id).join(), '3');

// ── Sonuç ───────────────────────────────────────────────────────────────────

console.log(`\n${passed} kontrol geçti.`);
if (failures.length > 0) {
  console.error(`\n${failures.length} kontrol BAŞARISIZ:`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('Tümü başarılı ✓');
