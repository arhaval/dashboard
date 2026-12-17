/** "Ne tutuyor?" hesabının testi: src/lib/what-works.ts */
import { whatWorks, mentionsTopic, median, type PerfItem } from '../src/lib/what-works';

let failed = 0;
function check(name: string, ok: boolean) {
  if (!ok) failed++;
  process.stdout.write(`${ok ? '✓' : '✗'} ${name}\n`);
}

const NOW = Date.parse('2026-12-18T12:00:00Z');
const daysAgo = (d: number) => new Date(NOW - d * 86_400_000).toISOString();
let n = 0;
const item = (p: Partial<PerfItem>): PerfItem => ({
  id: `i${n++}`, title: 'x', text: 'x', views: 1000, kind: 'ig_reels', genre: null, publishedAt: daysAgo(30), url: null, ...p,
});

check('ortanca tek', median([3, 1, 2]) === 2);
check('ortanca çift', median([1, 2, 3, 4]) === 2.5);
check('ortanca boş', median([]) === 0);

check('kelime başı + ek', mentionsTopic("XANTARES'in yeni takımı", { terms: ['xantares'] }));
check('Türkçe harf', mentionsTopic('Valve büyük GÜNCELLEME', { terms: ['guncelleme'] }));
check('kısa terim tam kelime', mentionsTopic('FUT kadroyu açıkladı', { terms: ['fut'] }));
check('kısa terim kelime içinde değil', !mentionsTopic('Futbol ve CS', { terms: ['fut'] }));
check('iki kelimelik terim', mentionsTopic('Eternal Fire kazandı', { terms: ['eternal fire'] }));
check('alakasız metin', !mentionsTopic('Aurora kazandı', { terms: ['xantares'] }));

const items: PerfItem[] = [
  ...Array.from({ length: 20 }, () => item({ views: 1000 })),
  ...Array.from({ length: 6 }, () => item({ text: 'XANTARES efsane', views: 3000 })),
  ...Array.from({ length: 6 }, () => item({ text: 'BBL maçı', views: 400 })),
  ...Array.from({ length: 3 }, () => item({ text: 'imoRR klip', views: 9000 })),
  ...Array.from({ length: 5 }, () => item({ kind: 'yt_short', views: 100 })),
  ...Array.from({ length: 6 }, () => item({ genre: 'Analiz/Tartışma', views: 2000 })),
  ...Array.from({ length: 6 }, () => item({ genre: 'Genel', views: 5000 })),
  item({ text: 'XANTARES', views: 999_999, publishedAt: daysAgo(3) }),
  item({ text: 'XANTARES', views: 999_999, publishedAt: daysAgo(400) }),
];
const w = whatWorks(items, NOW);
const works = new Set(w.works.map((g) => g.label));
const fails = new Set(w.fails.map((g) => g.label));

check('yeni ve çok eski içerik sayılmaz', w.total === items.length - 2);
check('XANTARES tutan', works.has('XANTARES'));
check('BBL tutmayan', fails.has('BBL'));
check('az örnekli konu listede yok', !works.has('imoRR'));
check('tür grubu', works.has('Analiz/Tartışma'));
check('"Genel" tür gruplanmaz', !works.has('Genel') && !fails.has('Genel'));
check('format kendi ortancasıyla: Shorts tutmayan değil', w.formats.find((f) => f.kind === 'yt_short')?.medianViews === 100);
check('tutanlar büyükten küçüğe', w.works.every((g, i) => i === 0 || w.works[i - 1].ratio >= g.ratio));
check('en iyi en kötü sıralı', (w.best[0]?.ratio ?? 0) >= (w.worst[0]?.ratio ?? 0));
check('en kötü ilk sırada en düşük', w.worst[0]?.views === 100 || w.worst[0]?.views === 400);
check('boş girdi', whatWorks([], NOW).total === 0);

if (failed) { process.stdout.write(`\n${failed} test başarısız\n`); process.exit(1); }
process.stdout.write('\nhepsi geçti\n');
