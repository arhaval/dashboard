/** `src/lib/x-series.ts` ve çekiliş notu kuralları. Çalıştır: npm run check:x-series */

import { X_QUESTIONS } from '../src/constants/x-questions';
import { karneVeriSchema } from '../src/lib/validations/gorsel';
import { giveawayNotes, isGiveaway, scoreTweets, type TweetRow } from '../src/lib/x-desk';
import { SERIES_KEY, karneIdeas, periodOf, pickedThisWeek, playerSeasons, questionIdeas, teamSeasons, type SeriesMatch } from '../src/lib/x-series';

let passed = 0;
const failures: string[] = [];
function eq(name: string, actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) passed += 1;
  else failures.push(`${name} — beklenmeyen: ${JSON.stringify(actual)}`);
}

const NONE = new Set<string>();
const at = (iso: string) => new Date(iso);

// ── Dönem ──
eq('14 Aralık: son 30 gün', periodOf(at('2026-12-14T12:00:00Z')).id, '2026-12');
eq('15 Aralık: yıl', periodOf(at('2026-12-15T12:00:00Z')).year, 2026);
eq('Ocak başı: geçen yıl', periodOf(at('2027-01-10T12:00:00Z')).year, 2026);
eq('11 Ocak: son 30 gün', periodOf(at('2027-01-11T12:00:00Z')).year, null);

// ── Hesap ──
const match = (i: number, takim: string, kazandi: boolean, players: [string, number, string?][], tam = true): SeriesMatch => ({
  id: `${takim}${i}`, baslangic: `2026-06-${String(i + 1).padStart(2, '0')}T15:00:00Z`, takim, slug: null, rakip: `Rakip${i}`, turnuva: null,
  kazandi, raunt: 48, tam, oyuncular: tam ? players.map(([nick, rating, ulke]) => ({ nick, ulke: ulke ?? 'tr', k: 30, d: 30, adr: 80, rating })) : [],
});
const results = [true, true, false, true, true, true];
const list = results.map((w, i) => match(i, 'Aurora Gaming', w, [['Wicadia', 1.1 + i * 0.1], ['jeorgesnorts', 2, 'us']], i !== 0));
eq('oyuncu: eksik maç ve yabancı girmez', playerSeasons(list), [
  { nick: 'Wicadia', team: 'Aurora Gaming', matches: 5, wins: 4, good: 5, best: { rating: 1.6, opponent: 'Rakip5' } },
]);
eq('takım: bütün maçlar, en uzun seri', teamSeasons(list), [
  { team: 'Aurora Gaming', matches: 6, complete: 5, wins: 5, losses: 1, longestStreak: 3 },
]);

// ── Fikirler ──
const june = at('2026-06-20T12:00:00Z');
const many = [
  ...list,
  ...results.map((w, i) => match(i, 'BBL', w, [['Aa', 1.9], ['Bb', 1.3], ['Cc', 1.25], ['Dd', 1.2]])),
  ...results.slice(0, 2).map((w, i) => match(i, 'Az Maç', w, [['Ee', 2.4]])),
];
const ideas = karneIdeas(many, june, NONE, { wicadia: 2 });
eq('oyuncu, sıralama, takım; ilgi gören önce', ideas.map((i) => i.key), [
  'ozel:karne:oyuncu:wicadia@aurora-gaming:2026-06', 'ozel:karne:siralama:2026-06', 'ozel:karne:takim:aurora-gaming:2026-06',
]);
eq('az maçlının karnesi çıkmaz', karneIdeas(many, june, NONE, { ee: 9 })[0].key.includes(':ee@'), false);
eq('kullanılan dönmez, yeri dolar', karneIdeas(many, june, new Set(ideas.map((i) => i.key)), {}).map((i) => i.key.split(':')[2]), ['oyuncu', 'takim', 'oyuncu']);
eq('yıl karnesinde az maç yetmez', karneIdeas(many, at('2026-12-20T12:00:00Z'), NONE, {}).filter((i) => !i.key.includes('siralama')).length, 0);
eq('eksik maç not düşülür', ideas[0].notes.some((n) => n.includes('1 maçında istatistik eksik')), true);
eq('rating ortalaması yazılmaz', ideas.some((i) => /ortalama|maç başına/i.test(i.tweet)), false);
eq('görsel verisi şablona uyar', ideas.every((i) => karneVeriSchema.safeParse(i.card).success), true);
eq('anahtarlar geçerli', ideas.every((i) => SERIES_KEY.test(i.key)), true);
eq('maç yoksa fikir yok', karneIdeas([], june, NONE, {}), []);

// ── Sorular ──
eq('soru kimlikleri tekil', new Set(X_QUESTIONS.map((q) => q.id)).size, X_QUESTIONS.length);
eq('soru anahtarları geçerli', X_QUESTIONS.every((q) => SERIES_KEY.test(`ozel:soru:${q.id}`)), true);
eq('soru tweet sınırında', X_QUESTIONS.every((q) => q.text.length <= 280), true);
const monday = questionIdeas(at('2027-03-01T08:00:00Z'), NONE).map((i) => i.key);
eq('hafta içinde değişmez', questionIdeas(at('2027-03-07T20:00:00Z'), NONE).map((i) => i.key), monday);
eq('ertesi hafta üçü de yeni', questionIdeas(at('2027-03-08T08:00:00Z'), NONE).filter((i) => monday.includes(i.key)).length, 0);
eq('yıl sorusu yalnız yıl sonunda', questionIdeas(at('2027-03-01T08:00:00Z'), NONE).some((i) => i.title.startsWith('Yılın')), false);
eq('kullanılan soru gelmez', questionIdeas(at('2027-03-01T08:00:00Z'), new Set(monday)).some((i) => monday.includes(i.key)), false);

const row = (key: string, decidedAt: string, decision: 'take' | 'skip' = 'take') => ({ id: key, key, title: '', tweet: '', decision, decidedAt });
const rows = [row('ozel:soru:a', '2027-03-02T10:00:00Z', 'skip'), row('ozel:karne:siralama:x', '2027-02-28T10:00:00Z')];
eq('geçilen, haftanın seçimi değildir', pickedThisWeek(rows, 'soru', at('2027-03-03T10:00:00Z')), null);
eq('geçen haftanın seçimi sayılmaz', pickedThisWeek(rows, 'karne', at('2027-03-03T10:00:00Z')), null);

// ── Çekiliş ──
const tweet = (id: string, posted_at: string, text: string, impressions: number, post_type: TweetRow['post_type'] = 'normal') =>
  ({ tweet_id: id, tweet_url: `https://x.com/i/${id}`, posted_at, text, impressions, likes: 1, replies: 1, reposts: 1, post_type, has_media: false, media_type: 'none' }) as unknown as TweetRow;
const day = [
  tweet('1', '2026-12-24T18:39:20Z', 'Yeni yıla özel 15 takipçimize forma hediye ediyoruz 🎁', 1000),
  tweet('2', '2026-12-24T18:40:07Z', 'İnstagram çekilişi: link', 100),
  tweet('3', '2026-12-24T16:02:11Z', 'HLTV Top 19: YEKINDAR', 200),
  tweet('4', '2026-12-24T19:00:00Z', 'çekilişe katıldım', 50, 'reply'),
];
const notes = giveawayNotes(day, '2026-12-20', '2026-12-25');
eq('çekiliş günü tek not, altındaki yanıt dahil', notes.map((n) => [n.day, n.at, n.tweets, n.impressions]), [['2026-12-24', '2026-12-24T18:39:20Z', 3, 1150]]);
eq('payı küçük duyuru not düşülmez', giveawayNotes([{ ...day[0], likes: 1 }, { ...day[2], likes: 900 }], '2026-12-20', '2026-12-25'), []);
eq('"çekilişle değil" çekiliş sayılmaz', isGiveaway({ text: 'Parayla veya çekilişle değil, CS bilgin ile' }), false);
eq('çekiliş kat hesabına girmez', scoreTweets(day, Date.parse('2026-12-30T00:00:00Z')).map((t) => t.tweet_id).includes('1'), false);

console.log(`\n${passed} kontrol geçti.`);
if (failures.length > 0) {
  console.error(`\n${failures.length} kontrol BAŞARISIZ:`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('Tümü başarılı ✓');
