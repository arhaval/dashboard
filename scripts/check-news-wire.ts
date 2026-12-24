/** Haber masasının ekran kuralları (`src/lib/news-wire.ts`). Veritabanına dokunmaz. */

import {
  clockTR, composeUrl, dayLabel, gapLabel, groupByDay, parseConfidence, parseHeadline, tweetLength, withoutMediaLink,
} from '../src/lib/news-wire';

let passed = 0;
const failures: string[] = [];
function eq(name: string, actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) passed += 1;
  else failures.push(`${name} — beklenmeyen: ${JSON.stringify(actual)}`);
}

eq('başlık: söylenti öneki', parseHeadline("SÖYLENTİ: BIG, JBOEN'i geri çağırabilir"), { text: "BIG, JBOEN'i geri çağırabilir", rivalFirst: false });
eq('başlık: rakip önde', parseHeadline('[RAKİP ÖNDE] TYLOO oyuncusu Zero'), { text: 'TYLOO oyuncusu Zero', rivalFirst: true });
eq('başlık: isimli iki nokta kalır', parseHeadline('Jame: Yeni Cobblestone oynanamaz').text, 'Jame: Yeni Cobblestone oynanamaz');
eq('başlık: yalnız işaret kaybolmaz', parseHeadline('[RAKİP ÖNDE]').text, '[RAKİP ÖNDE]');

eq('güven: yalın', parseConfidence('RESMİ'), { label: 'Resmî', tone: 'success', detail: null });
eq('güven: açıklamalı', parseConfidence('DOĞRULANDI (HLTV sayfasından teyit edildi)'), { label: 'Doğrulandı', tone: 'success', detail: 'HLTV sayfasından teyit edildi' });
eq('güven: söylenti', parseConfidence('SÖYLENTİ')?.tone, 'warning');
eq('güven: doğrulanmadı yeşil değil', parseConfidence('DOĞRULANMADI')?.tone, 'warning');
eq('güven: tanınmayan kaybolmaz', parseConfidence('Yarı resmî kaynak'), { label: 'Belirsiz', tone: 'neutral', detail: 'Yarı resmî kaynak' });
eq('güven: boş', parseConfidence('  '), null);

eq('saat Türkiye', clockTR('2026-12-24T20:15:07+00:00'), '23:15');
eq('gün: bugün', dayLabel('2026-12-25', '2026-12-25'), 'Bugün');
eq('gün: dün', dayLabel('2026-12-24', '2026-12-25'), 'Dün');
eq('gün: tarih', dayLabel('2026-12-20', '2026-12-25'), '20 Aralık Pazar');
eq('gruplar Türkiye gününe göre', groupByDay([
  { createdAt: '2026-12-24T21:30:00+00:00' }, { createdAt: '2026-12-24T20:15:00+00:00' }, { createdAt: '2026-12-24T09:00:00+00:00' },
]).map((g) => [g.day, g.items.length]), [['2026-12-25', 1], ['2026-12-24', 2]]);

eq('ara: dakika', gapLabel('2026-12-22T10:30:00Z', '2026-12-22T11:06:00Z'), '36 dk sonra');
eq('ara: önce', gapLabel('2026-12-22T10:30:00Z', '2026-12-22T08:30:00Z'), '2 sa önce');
eq('uzunluk: Türkçe harf tek', tweetLength('şğıİ'), 4);
eq('uzunluk: emoji iki', tweetLength('🚨 a'), 4);
eq('uzunluk: bağlantı 23', tweetLength('bak https://www.hltv.org/news/46291/cok-uzun-bir-adres'), 27);
eq('gönderi adresi', composeUrl('a & b'), 'https://x.com/intent/post?text=a%20%26%20b');
eq('medya bağlantısı düşer', withoutMediaLink('metin https://t.co/a içinde https://t.co/b', true), 'metin https://t.co/a içinde');
eq('medyasızda kalır', withoutMediaLink('metin https://t.co/b', false), 'metin https://t.co/b');

console.log(`\n${passed} kontrol geçti.`);
if (failures.length > 0) {
  console.error(`\n${failures.length} kontrol BAŞARISIZ:`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('Tümü başarılı ✓');
