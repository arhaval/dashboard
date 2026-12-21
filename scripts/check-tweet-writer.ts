/**
 * Haberden tweet yazdırmanın saf katmanı.
 *
 *   pnpm exec tsx scripts/check-tweet-writer.ts
 *
 * Veritabanına ve modele dokunmaz. Kritik kurallar:
 *   1. Üslup ÖRNEKTEN gelir, kuraldan değil — örnekler prompt'a girmeli.
 *   2. "Soruyla bitirme zorunluluğu yok" prompt'ta açıkça yazmalı: Grok'un
 *      bozulma sebebi tam olarak buydu.
 *   3. Modelin cevabı ayrıştırılamazsa HİÇBİR ŞEY KAYBOLMAZ — cevabın
 *      tamamı tek seçenek olur.
 */

import {
  EXAMPLE_COUNT,
  SEPARATOR,
  VARIANT_COUNT,
  buildTweetPrompt,
  parseTweetVariants,
  pickExamples,
  type TweetSource,
} from '../src/lib/tweet-writer';

let passed = 0;
const failures: string[] = [];

function check(name: string, condition: boolean, detail?: unknown) {
  if (condition) { passed += 1; return; }
  failures.push(detail === undefined ? name : `${name} — beklenmeyen: ${JSON.stringify(detail)}`);
}
function eq(name: string, actual: unknown, expected: unknown) {
  check(name, JSON.stringify(actual) === JSON.stringify(expected), actual);
}

function tw(over: Partial<TweetSource> = {}): TweetSource {
  return {
    text: 'Bu yeterince uzun bir ornek tweet metnidir, uslup tasir.',
    impressions: 1000,
    post_type: 'normal',
    has_media: false,
    posted_at: '2026-12-01T12:00:00Z',
    ...over,
  };
}

// ── 1. Örnek seçimi ─────────────────────────────────────────────────────────

const kaynak: TweetSource[] = [
  tw({ text: 'EN COK GORUNTULENEN uzun bir tweet metni burada duruyor.', impressions: 90000 }),
  tw({ text: 'Ikinci sirada duran yine yeterince uzun bir tweet metni.', impressions: 50000 }),
  // Yanıt: üslup örneği olmamalı.
  tw({ text: 'Bu bir yanit ama cok yuksek goruntulenme aldi diyelim ki.', impressions: 99999, post_type: 'reply' }),
  // Alıntı: aynı sebeple elenir.
  tw({ text: 'Bu bir alinti tweet ve yine uzun bir metin tasiyor burada.', impressions: 99998, post_type: 'quote' }),
  // Çok kısa: "aynen" gibi paylaşımlar üslup taşımaz.
  tw({ text: 'aynen', impressions: 80000 }),
  // Gösterimi gelmemiş.
  tw({ text: 'Gosterimi henuz gelmemis uzunca bir tweet metni burada var.', impressions: null }),
];

const ornekler = pickExamples(kaynak);
eq('örnek sayısı', ornekler.length, 2);
check('yanıt elenir', !ornekler.some((o) => o.text.includes('yanit')), ornekler);
check('alıntı elenir', !ornekler.some((o) => o.text.includes('alinti')), ornekler);
check('çok kısa elenir', !ornekler.some((o) => o.text === 'aynen'), ornekler);
check('gösterimsiz elenir', !ornekler.some((o) => o.text.includes('gelmemis')), ornekler);
eq('en çok görüntülenen başta', ornekler[0]?.impressions, 90000);

// Bağlantılar temizlenir: t.co kısaltması üslup taşımıyor.
const baglantili = pickExamples([
  tw({ text: 'Bu tweet bir baglanti iceriyor https://t.co/abc123 ve devam ediyor.', impressions: 5000 }),
]);
check('bağlantı temizlenir', !baglantili[0]?.text.includes('http'), baglantili[0]?.text);
check('metnin kalanı durur', (baglantili[0]?.text ?? '').includes('devam ediyor'), baglantili[0]?.text);

eq('varsayılan örnek sayısı', EXAMPLE_COUNT, 10);
eq('seçenek sayısı', VARIANT_COUNT, 3);

// ── 2. EN KRİTİK: prompt örnekleri ve soru kuralını taşımalı ────────────────

const prompt = buildTweetPrompt({
  title: 'Aurora kadrosunu açıkladı',
  facts: 'Aurora 2027 kadrosunda woxic ve XANTARES yer alıyor.',
  examples: ornekler,
});

check('örnekler prompt\'a girer', prompt.includes('EN COK GORUNTULENEN'), prompt.slice(0, 200));
check('örneğin görüntülenmesi yazılır', prompt.includes('90.000'), prompt.slice(0, 400));
check('haberin olguları girer', prompt.includes('woxic'), prompt.slice(-400));
check('başlık girer', prompt.includes('Aurora kadrosunu açıkladı'));

// Grok'un bozulma sebebi: her tweet'i soruya çevirmek. Kural açık olmalı.
// Türkçe büyük İ ile düz karşılaştırma: JS'in case-insensitive eşlemesi
// "DEĞİLSİN" ile "değilsin"i eşleştirmiyor.
check('soru zorunluluğu reddedilir', prompt.includes('ZORUNDA DEĞİLSİN'), 'kural yok');
check('"Sizce" kalıbı yasaklanır', prompt.includes('Sizce'), 'kalıp uyarısı yok');
// Motor'un kuralıyla aynı: uydurma olgu en pahalı hata.
check('olgu uydurma yasağı var', /EKLEME/.test(prompt), 'uydurma yasağı yok');
check('ayraç bildirilir', prompt.includes(SEPARATOR));

// Çok uzun olgu metni prompt'u şişirmemeli.
const uzun = buildTweetPrompt({ title: 'x', facts: 'a'.repeat(9000), examples: ornekler });
check('olgu metni kırpılır', uzun.length < 9000, uzun.length);

// ── 3. Cevabın ayrıştırılması ───────────────────────────────────────────────

const cevap = ['Birinci tweet.', SEPARATOR, 'Ikinci tweet.', SEPARATOR, 'Ucuncu tweet.'].join('\n');
eq('üç seçenek', parseTweetVariants(cevap), ['Birinci tweet.', 'Ikinci tweet.', 'Ucuncu tweet.']);

// Model kurala rağmen numara/tırnak ekleyebiliyor.
eq('numara temizlenir', parseTweetVariants('1. Birinci\n---\n2) Ikinci'), ['Birinci', 'Ikinci']);
eq('"Seçenek" temizlenir', parseTweetVariants('Seçenek 1: Birinci'), ['Birinci']);
eq('tırnak temizlenir', parseTweetVariants('"Tirnakli tweet"'), ['Tirnakli tweet']);

// Çok satırlı tweet bozulmamalı.
const cokSatir = parseTweetVariants(`Baslik satiri\n\nIkinci satir\n${SEPARATOR}\nTek satir`);
eq('çok satırlı korunur', cokSatir[0], 'Baslik satiri\n\nIkinci satir');

// ── 4. Ayraç yoksa hiçbir şey kaybolmaz ─────────────────────────────────────

eq('ayraçsız cevap tek seçenek', parseTweetVariants('Ayrac koymayi unuttum ama tweet bu.'),
  ['Ayrac koymayi unuttum ama tweet bu.']);
eq('boş cevap', parseTweetVariants('   '), []);
// Fazla seçenek gelirse istenen sayıya inilir.
eq('fazlası kırpılır',
  parseTweetVariants(['a', SEPARATOR, 'b', SEPARATOR, 'c', SEPARATOR, 'd'].join('\n')).length, VARIANT_COUNT);
// Boş parçalar atılır.
eq('boş parça atılır', parseTweetVariants(`a\n${SEPARATOR}\n\n${SEPARATOR}\nb`), ['a', 'b']);

// ── Sonuç ───────────────────────────────────────────────────────────────────

console.log(`\n${passed} kontrol geçti.`);
if (failures.length > 0) {
  console.error(`\n${failures.length} kontrol BAŞARISIZ:`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('Tümü başarılı ✓');
