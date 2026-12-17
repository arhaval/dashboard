/**
 * Instagram haftalık hedef ve sabah bildirimi. Veritabanına dokunmaz.
 *
 *   pnpm exec tsx scripts/check-instagram-goal.ts
 */

import { compactTR, dailyDigest, goalPace } from '../src/lib/instagram-goal';

let passed = 0;
const failures: string[] = [];
function check(name: string, condition: boolean, detail?: unknown) {
  if (condition) { passed += 1; return; }
  failures.push(detail === undefined ? name : `${name} — beklenmeyen: ${JSON.stringify(detail)}`);
}

check('bin yazımı', compactTR(52_340) === '52,3 bin', compactTR(52_340));
check('milyon yazımı', compactTR(1_234_000) === '1,23 milyon', compactTR(1_234_000));
check('küçük sayı', compactTR(840) === '840');

// 2. gün, taban 2/7 = 85.714
check('gerideyken BEHIND', goalPace(60_000, 2).status === 'BEHIND', goalPace(60_000, 2));
check('tabana göre yolunda', goalPace(100_000, 2).status === 'ON_TRACK', goalPace(100_000, 2));
check('üst hedef temposunda', goalPace(150_000, 2).status === 'STRETCH', goalPace(150_000, 2));
check('kalan günlük ihtiyaç', goalPace(100_000, 2).perDayNeeded === 40_000, goalPace(100_000, 2));
check('taban aşıldıysa ihtiyaç yok', goalPace(320_000, 4).perDayNeeded === 0);

const mid = dailyDigest({ views: 52_340, likes: 1240, comments: 85 }, 100_000, 2);
check('başlık dünün görüntülenmesi', mid.title === '📸 Dün: 52,3 bin görüntülenme', mid.title);
check('gövde beğeni ve yorum', mid.body.startsWith('1.240 beğeni · 85 yorum.'), mid.body);
check('gövde haftanın durumu', mid.body.includes('Hafta: 100 bin / 300 bin (2. gün)') && mid.body.includes('günde 40 bin'), mid.body);

const end = dailyDigest({ views: 40_000, likes: 900, comments: 30 }, 280_000, 7);
check('hafta sonu: altında kalındı', end.body.includes('Hafta bitti: hedefin 20 bin altında kalındı.'), end.body);
check('hafta sonu: hedef tuttu', dailyDigest({ views: 1, likes: 0, comments: 0 }, 310_000, 7).body.includes('hedef tuttu'));
check('hafta sonu: üst hedef', dailyDigest({ views: 1, likes: 0, comments: 0 }, 520_000, 7).body.includes('üst hedef'));

if (failures.length) {
  console.error(`✗ instagram hedefi: ${failures.length} hata\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log(`✓ instagram hedefi: ${passed} kontrol geçti`);
