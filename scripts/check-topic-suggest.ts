/**
 * Konu önerisinin deterministik doğrulaması. Veritabanına dokunmaz.
 *
 *   pnpm exec tsx scripts/check-topic-suggest.ts
 */

import { candidateWords, normalize, suggestTopics, weeklyPicks, type CorpusItem } from '../src/lib/topic-suggest';

let passed = 0;
const failures: string[] = [];
function check(name: string, condition: boolean, detail?: unknown) {
  if (condition) { passed += 1; return; }
  failures.push(detail === undefined ? name : `${name} — beklenmeyen: ${JSON.stringify(detail)}`);
}

// yazım
check('kesme işareti sonrası atılır', normalize("XANTARES'in") === 'xantares');
check('Türkçe harf sadeleşir', normalize('Güncellemesi') === 'guncellemesi');
const words = candidateWords("Ya olsaydı? Aurora'nın BBL ile 5 yıl önce");
check('kısa ve dolgu kelimeler girmez, kısaltma girer', JSON.stringify(words.map((w) => w.key)) === '["aurora","bbl"]', words);

// sıralama
const item = (text: string, views: number, kind = 'reels'): CorpusItem => ({ text, views, kind });
const corpus: CorpusItem[] = [
  ...Array.from({ length: 10 }, (_, i) => item(`Sıradan gönderi ${i}`, 1000)),
  item('XANTARES efsane', 3000), item("XANTARES'in kariyeri", 2500), item('XANTARES yeni takım', 2000),
  item('BBL maç sonucu', 400), item('BBL kadro', 500), item('BBL turnuva', 600),
  item('Uzun video', 50, 'video'), item('Uzun video 2', 50, 'video'),
];
const idea = (id: string, title: string, up = 0, down = 0) => ({ id, title, created_at: `2026-12-0${id.length}`, up, down });
const sorted = suggestTopics([idea('a', 'BBL hakkında'), idea('bb', 'XANTARES serisi'), idea('ccc', 'Hiç geçmeyen konu')], corpus);
check('güçlü konu önde', sorted[0].id === 'bb', sorted.map((s) => s.id));
check('verisiz fikir ortada', sorted[1].id === 'ccc' && sorted[1].signal === null, sorted[1]);
check('zayıf konu işaretli', sorted[2].weak === true, sorted[2]);
check('gerekçe kelimeyi ve katı söyler', sorted[0].reason.includes('XANTARES') && sorted[0].reason.includes('2,5 katı'), sorted[0].reason);
check('tür kendi ortancasıyla kıyaslanır (video 50 = 1 kat)', !sorted.some((s) => s.reason.includes('video')));

// oy
const voted = suggestTopics([idea('a', 'Hiç geçmeyen A'), idea('bb', 'Hiç geçmeyen B', 3)], corpus);
check('olumlu oy öne alır', voted[0].id === 'bb', voted);

// az örnek
const thin: CorpusItem[] = [...corpus, ...Array.from({ length: 40 }, (_, i) => item(`Dolgu ${i}`, 1000)), item('Onliner tek', 4000), item('Onliner iki', 4000), item('Onliner üç', 4000)];
const thinSorted = suggestTopics([idea('a', 'XANTARES serisi'), idea('bb', 'Onliner nedir')], [...thin,
  ...Array.from({ length: 30 }, (_, i) => item(`XANTARES ${i}`, 2500))]);
check('az örnekli 4 kat, çok örnekli 2,5 katı geçmez', thinSorted[0].id === 'a', thinSorted.map((s) => [s.id, s.score]));

// haftalık seçim
const dup = suggestTopics([idea('a', 'XANTARES bir'), idea('bb', 'XANTARES iki'), idea('ccc', 'BBL üç'), idea('dddd', 'Yepyeni')], corpus);
const picks = weeklyPicks(dup);
check('aynı konudan bir fikir', picks.filter((p) => p.signal?.word === 'XANTARES').length === 1, picks);
check('zayıf konu önerilmez', !picks.some((p) => p.weak), picks);

if (failures.length) {
  console.error(`✗ konu önerisi: ${failures.length} hata\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log(`✓ konu önerisi: ${passed} kontrol geçti`);
