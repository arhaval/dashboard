/**
 * Yükseliş/düşüş göstergesinin saf katmanı.
 *
 *   pnpm exec tsx scripts/check-trend.ts
 *
 * İki tuzak burada kilitleniyor:
 *  1. Önceki dönem sıfırken yüzde hesaplanamaz. "+%100" yazmak uydurmadır ve
 *     ekranda hata gibi durmaz — sadece yanlış bir başarı hissi verir.
 *  2. Renk artışa değil İYİYE bağlı. Gider %40 arttığında yeşil ok çıkarsa
 *     panel kötü haberi iyi haber gibi gösterir.
 */

import { directionOf, isGood, pctChange } from '../src/components/ui/trend';

let passed = 0;
const failures: string[] = [];

function eq(name: string, actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) { passed += 1; return; }
  failures.push(`${name} — beklenen ${JSON.stringify(expected)}, gelen ${JSON.stringify(actual)}`);
}

// ── Yüzde değişim ───────────────────────────────────────────────────────────

eq('artış', pctChange(12, 8), 50);
eq('düşüş', pctChange(6, 10), -40);
eq('değişim yok', pctChange(9, 9), 0);
eq('yuvarlama', pctChange(7, 3), 133);

// Önceki sıfır: oran tanımsız.
eq('önceki sıfır → null', pctChange(5, 0), null);
eq('ikisi de sıfır → null', pctChange(0, 0), null);
// Negatif tabanda da yön doğru olmalı (zararlı aydan daha az zararlı aya).
eq('negatif taban', pctChange(-5, -10), 50);
eq('geçersiz sayı → null', pctChange(Number.NaN, 10), null);

// ── Yön ─────────────────────────────────────────────────────────────────────

eq('pozitif yukarı', directionOf(50), 'up');
eq('negatif aşağı', directionOf(-40), 'down');
eq('sıfır yatay', directionOf(0), 'flat');
eq('null yatay', directionOf(null), 'flat');

// ── İyi mi kötü mü ──────────────────────────────────────────────────────────
// Gelirde yükseliş iyi; giderde yükseliş KÖTÜ.

eq('gelir artarsa iyi', isGood('up', 'up'), true);
eq('gelir düşerse kötü', isGood('down', 'up'), false);
eq('gider artarsa kötü', isGood('up', 'down'), false);
eq('gider düşerse iyi', isGood('down', 'down'), true);
eq('yatayda iyi/kötü yok', isGood('flat', 'up'), null);

// ── Sonuç ───────────────────────────────────────────────────────────────────

console.log(`\n${passed} kontrol geçti.`);
if (failures.length > 0) {
  console.error(`\n${failures.length} kontrol BAŞARISIZ:`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('Tümü başarılı ✓');
