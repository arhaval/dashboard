/** Kart ↔ video eşleştirme kuralları (`src/lib/content-match.ts`). */

import { bestReelFor, shingles, shortcodeOf, textOverlap, youtubeTwin } from '../src/lib/content-match';

let passed = 0;
const failures: string[] = [];
function check(name: string, ok: boolean) {
  if (ok) { passed += 1; console.log(`✓ ${name}`); } else { failures.push(name); console.log(`✗ ${name}`); }
}

const story = 'Polisin bastığı, oyuncuların pasaportlarına el konduğu, kazananın ise tek kuruş alamadığı bir turnuva düşünün. '
  + 'Yıl 2015, yer Malta. Gaming Paradise adı verilen bu etkinlik espor tarihinin en kötü turnuvası olarak hatırlanıyor. '
  + 'Oyuncular otel parasını kendileri ödemek zorunda kaldı ve organizatör ortadan kayboldu.';
// Döküm: aynı metin, küçük yazım farklarıyla.
const heard = 'Polisin bastığı ve oyuncuların pasaportlarına el konduğu, kazananın ise tek kuruş alamadığı bir turnuva düşünün. '
  + 'Yıl 2015, yer Malta. Gaming Paradise adı verilen bu etkinlik e-spor tarihinin en kötü turnuvası olarak hatırlanıyor. '
  + 'Oyuncular otel parasını kendileri ödemek zorunda kaldı ve organizatör ortadan kayboldu.';
const other = 'XANTARES dünyanın en saf rifler oyuncusu olabilir mi? Kariyeri boyunca attığı headshot oranı ve açılış düelloları '
  + 'onu Avrupa sahnesinin en korkulan isimlerinden biri yaptı. Peki takım oyununda aynı etkiyi gösterebiliyor mu?';

check('parça: Türkçe harf ve noktalama sadeleşir', shingles('Şimdi, ÇOK güzel!').has('simdi cok guzel'));
check('örtüşme: aynı metin yüksek', textOverlap(shingles(story), shingles(heard)) > 0.6);
check('örtüşme: başka metin ≈ 0', textOverlap(shingles(story), shingles(other)) < 0.05);
check('örtüşme: boş → 0', textOverlap(new Set(), shingles(story)) === 0);

check('kısa kod: reel', shortcodeOf('https://www.instagram.com/reel/DbON2uxNz1Q/?igsh=x') === 'DbON2uxNz1Q');
check('kısa kod: gönderi', shortcodeOf('https://www.instagram.com/p/DbgVjbfDZLV/') === 'DbgVjbfDZLV');
check('kısa kod: yok → null', shortcodeOf('https://youtu.be/abc') === null && shortcodeOf(null) === null);

const card = { text: story, createdAt: '2026-07-10T10:00:00Z' };
const reels = [
  { shortcode: 'BASKA', transcript: other, publishedAt: '2026-07-15T10:00:00Z', views: 90_000 },
  { shortcode: 'DENEME', transcript: heard, publishedAt: '2026-07-16T08:00:00Z', views: 113 },
  { shortcode: 'ASIL', transcript: heard, publishedAt: '2026-07-16T10:00:00Z', views: 20_029 },
  { shortcode: 'ESKI', transcript: heard, publishedAt: '2026-06-01T10:00:00Z', views: 50_000 },
];
const m = bestReelFor(card, reels);
check('eşleşme: doğru Reels bulunur', m?.reel.shortcode === 'ASIL');
check('eşleşme: deneme Reels\'i değil asıl paylaşım', m?.reel.shortcode !== 'DENEME');
check('eşleşme: karttan çok önceki video alınmaz', bestReelFor(card, [reels[3]]) === null);
check('eşleşme: başka konu eşleşmez', bestReelFor(card, [reels[0]]) === null);
check('eşleşme: kısa metin eşleşmez', bestReelFor({ text: 'Gaming Paradise 2015', createdAt: card.createdAt }, reels) === null);

const reel = { publishedAt: '2026-07-16T15:00:00Z', durationSeconds: 87.9 };
const videos = [
  { videoId: 'UZAK', publishedAt: '2026-07-30T15:00:00Z', durationSeconds: 88 },
  { videoId: 'IKIZ', publishedAt: '2026-07-16T17:16:00Z', durationSeconds: 88 },
  { videoId: 'KISA', publishedAt: '2026-07-16T17:00:00Z', durationSeconds: 71 },
  { videoId: 'SURESIZ', publishedAt: '2026-07-16T17:00:00Z', durationSeconds: null },
];
check('ikiz: aynı süre ve gün', youtubeTwin(reel, videos)?.videoId === 'IKIZ');
check('ikiz: süre farklıysa yok', youtubeTwin(reel, [videos[2]]) === null);
check('ikiz: günler uzaksa yok', youtubeTwin(reel, [videos[0]]) === null);
check('ikiz: Reels süresi bilinmiyorsa yok', youtubeTwin({ ...reel, durationSeconds: null }, videos) === null);

console.log(`\n${passed} kontrol geçti.`);
if (failures.length > 0) {
  console.error(`\n${failures.length} kontrol BAŞARISIZ:`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('Tümü başarılı ✓');
