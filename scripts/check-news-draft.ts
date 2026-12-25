/**
 * Grok haber taslağının ayrıştırılması.
 *
 *   pnpm exec tsx scripts/check-news-draft.ts
 *
 * Veritabanına dokunmaz. En kritik kural: AYRIŞTIRILAMAYAN TASLAK
 * KAYBOLMAZ. Grok biçimi değiştirirse ekran boş kalmamalı, ham metne
 * düşmeli — haberin kendisi her zaman okunabilir olmalı.
 */

import {
  DISPLAY_LABELS,
  DRAFT_LABELS,
  NOTE_LABELS,
  adviceOf,
  confidenceTone,
  linkify,
  parseNewsDraft,
  stripAdvice,
} from '../src/lib/news-draft';

let passed = 0;
const failures: string[] = [];

function check(name: string, condition: boolean, detail?: unknown) {
  if (condition) { passed += 1; return; }
  failures.push(detail === undefined ? name : `${name} — beklenmeyen: ${JSON.stringify(detail)}`);
}
function eq(name: string, actual: unknown, expected: unknown) {
  check(name, JSON.stringify(actual) === JSON.stringify(expected), actual);
}

// Canlıdan alınmış gerçek bir taslak (2026-12-20).
const GERCEK = [
  '- Kaynak: https://www.hltv.org/news/46291/top-20-players-of-2026-introduction',
  '- Güven: RESMİ',
  '- Türk ilgisi: Duyuruda henüz oyuncu sıralaması yok; ancak HLTV Awards 2026 panel adaylıklarında Aurora ve FUT isimleri yer aldı.',
  '- Öneri: AT (HLTV takvim görseli + soru) — soru ile biten gönderiler 3.915 medyan görüntülenmeye ulaşıyor.',
  '- Geçmiş bağlantısı: 19 Aralık\'ta açıklanan HLTV Awards 2026 panel adaylıklarının ardından takvim netleşti.',
  '',
  'HLTV, 2026\'nın En İyi 20 CS2 Oyuncusu listesinin 23 Aralık\'tan itibaren açıklanacağını duyurdu.',
  '',
  '```',
  'HLTV Top 20 geri sayımı başlıyor ⏳',
  '',
  'Sence 1 numara kim olur?',
  '```',
].join('\n');

const p = parseNewsDraft(GERCEK);

// ── 1. Hazır tweet ayrılır ──────────────────────────────────────────────────
//
// En değerli parça buydu ve metnin içinde kayboluyordu.

check('hazır tweet bulunur', p.tweet !== null);
check('tweet ilk satırı', (p.tweet ?? '').startsWith('HLTV Top 20 geri sayımı başlıyor'), p.tweet);
check('tweet son satırı', (p.tweet ?? '').endsWith('Sence 1 numara kim olur?'), p.tweet);
check('tweet özete sızmaz', !p.summary.includes('geri sayımı başlıyor'), p.summary);
check('tweet alanlara sızmaz', !JSON.stringify(p.fields).includes('geri sayımı'), p.fields);

// ── 2. Etiketli satırlar ────────────────────────────────────────────────────

eq('güven ayrı tutulur', p.confidence, 'RESMİ');
check('güven alanlara girmez', !p.fields.some((f) => f.label === 'Güven'), p.fields);
eq('alan sırası', p.fields.map((f) => f.label), ['Kaynak', 'Türk ilgisi', 'Öneri', 'Geçmiş bağlantısı']);
check('Türk ilgisi dolu', (p.fields.find((f) => f.label === 'Türk ilgisi')?.value ?? '').includes('Aurora'));

// ── 3. Öneri "at mı, bekle mi" ──────────────────────────────────────────────

eq('AT önerisi', p.advice, 'AT');
eq('BEKLE önerisi', adviceOf('BEKLE — resmî açıklama gelsin'), 'BEKLE');
eq('küçük harf AT', adviceOf('at (görselle)'), 'AT');
eq('tanınmayan öneri', adviceOf('Paylaşılabilir'), null);
eq('boş öneri', adviceOf(null), null);

// ── 4. Güvenin rengi ────────────────────────────────────────────────────────

eq('RESMİ yeşil', confidenceTone('RESMİ'), 'success');
eq('DOĞRULANDI yeşil', confidenceTone('DOĞRULANDI (HLTV)'), 'success');
eq('SÖYLENTİ sarı', confidenceTone('SÖYLENTİ'), 'warning');
eq('bilinmeyen nötr', confidenceTone('BELKİ'), 'neutral');
eq('boş nötr', confidenceTone(null), 'neutral');

// ── 5. Özet ─────────────────────────────────────────────────────────────────

check('özet serbest metni alır', p.summary.includes('En İyi 20 CS2 Oyuncusu'), p.summary);
check('özette etiket kalmaz', !p.summary.includes('Güven:'), p.summary);

// ── 6. EN KRİTİK: ayrıştırılamayan taslak kaybolmaz ─────────────────────────
//
// Grok biçimi değiştirirse ekran boş kalmamalı.

const duz = parseNewsDraft('Hiçbir etiketi olmayan düz bir haber metni.');
eq('düz metin özete düşer', duz.summary, 'Hiçbir etiketi olmayan düz bir haber metni.');
eq('düz metinde alan yok', duz.fields, []);
eq('düz metinde tweet yok', duz.tweet, null);
eq('ham metin her zaman durur', duz.raw, 'Hiçbir etiketi olmayan düz bir haber metni.');

const bos = parseNewsDraft(null);
eq('tür damgası atılır', parseNewsDraft('🔥 VİRAL KLİP & 💡 ŞAŞIRTICI OLGU\nGüven: RESMİ').summary, '');
eq('damgadan sonraki metin kalır', parseNewsDraft('🔥 VİRAL KLİP — CS2 maçlarını 3D izleten proje (13-14)').summary, 'CS2 maçlarını 3D izleten proje (13-14)');
eq('sıradan özet kırpılmaz', parseNewsDraft('🚨 HLTV listeyi açıkladı').summary, '🚨 HLTV listeyi açıkladı');
eq('boş taslak çökmez', bos.summary, '');
eq('boş taslak ham', bos.raw, '');

// Tire olmadan gelen etiket de tanınır.
// Tırnaksız gelen tweet (19–21 Aralık haberleri).
const UZUN = 'FURIA CS\'nin resmî PGL Major Singapore 2026 şampiyonluk vlogunda konuşan FalleN, üç şampiyonluk yılına dikkat çekip espri yaptı ve yayında uzun uzun anlattı.';
const parca = (metin: string) => { const { summary, tweet } = parseNewsDraft(metin); return { summary, tweet }; };
eq('tırnaksız: uzun ilk paragraf özet', parca(`- Güven: RESMİ\n\n${UZUN}\n\nFalleN: "2036"\n\nSizce?`), { summary: UZUN, tweet: 'FalleN: "2036"\n\nSizce?' });
eq('tırnaksız: başlıklı', parca('RAKİP ÖNDE\n- Güven: RESMİ\n\nÖzet: Kısa özet.\n\nHazır X taslağı:\nGiriş 🏆\n\nSizce?'), { summary: 'Kısa özet.', tweet: 'Giriş 🏆\n\nSizce?' });
eq('tırnaksız: özetsiz tweet', parca('- Güven: RESMİ\n\nGiriş 😳\n\nAyrıntı.'), { summary: '', tweet: 'Giriş 😳\n\nAyrıntı.' });
eq('tek paragraf tweet değildir', parca('- Güven: RESMİ\n\nTek paragraf.'), { summary: 'Tek paragraf.', tweet: null });

const tiresiz = parseNewsDraft('Güven: SÖYLENTİ\nÖneri: BEKLE — henüz erken');
eq('tiresiz güven', tiresiz.confidence, 'SÖYLENTİ');
eq('tiresiz öneri', tiresiz.advice, 'BEKLE');

// Alt satıra taşan etiket değeri aynı alana eklenir.
const tasan = parseNewsDraft('- Türk ilgisi: ilk satır\nikinci satır\n\nözet burada');
eq('taşan değer birleşir',
  tasan.fields.find((f) => f.label === 'Türk ilgisi')?.value, 'ilk satır ikinci satır');
eq('boş satırdan sonrası özet', tasan.summary, 'özet burada');

// ── 7. Adresler tıklanabilir ────────────────────────────────────────────────

const parcalar = linkify('Kaynak https://hltv.org/x sayfasında, ayrıca https://a.co/b.');
eq('bağlantı sayısı', parcalar.filter((x) => x.href).length, 2);
eq('ilk bağlantı', parcalar.find((x) => x.href)?.href, 'https://hltv.org/x');
check('cümle sonu noktası bağlantıya girmez',
  parcalar.filter((x) => x.href).every((x) => !x.href!.endsWith('.')), parcalar);
check('düz metin korunur', parcalar.some((x) => !x.href && x.text.includes('sayfasında')), parcalar);
eq('adressiz metin tek parça', linkify('bağlantı yok').length, 1);

// ── 7b. Ekran adları ve sadeleştirme ────────────────────────────────────────

eq('Türk ilgisi ekranda', DISPLAY_LABELS['Türk ilgisi'], 'Bizim için önemi');
eq('Öneri ekranda', DISPLAY_LABELS['Öneri'], 'Gerekçe');
eq('Geçmiş bağlantısı ekranda', DISPLAY_LABELS['Geçmiş bağlantısı'], 'Önceki haberlerle bağı');
// Kaynak notlarda tekrar edilmez: bağlantı pencerenin üstünde duruyor.
check('Kaynak notlarda yok', !NOTE_LABELS.includes('Kaynak'), NOTE_LABELS);
check('Güven notlarda yok', !NOTE_LABELS.includes('Güven'), NOTE_LABELS);

// Karar rozette; gerekçe metninde tekrar edilmesin.
eq('AT öneki atılır', stripAdvice('AT — görselle paylaş'), 'görselle paylaş');
eq('parantezli önek atılır', stripAdvice('AT (takvim görseli + soru) — soru ile biten gönderiler'), 'soru ile biten gönderiler');
eq('BEKLE öneki atılır', stripAdvice('BEKLE — resmî açıklama gelsin'), 'resmî açıklama gelsin');
// Önek yoksa metin bozulmaz.
eq('öneksiz metin korunur', stripAdvice('Görselle paylaşmak daha verimli'), 'Görselle paylaşmak daha verimli');
// Metnin tamamı önekse boşa düşmesin.
eq('yalnız önek varsa metin kalır', stripAdvice('AT'), 'AT');

// ── 8. Etiket listesi ───────────────────────────────────────────────────────

eq('etiketler', [...DRAFT_LABELS],
  ['Kaynak', 'Güven', 'Türk ilgisi', 'Öneri', 'Geçmiş bağlantısı']);

// ── Sonuç ───────────────────────────────────────────────────────────────────

console.log(`\n${passed} kontrol geçti.`);
if (failures.length > 0) {
  console.error(`\n${failures.length} kontrol BAŞARISIZ:`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('Tümü başarılı ✓');
