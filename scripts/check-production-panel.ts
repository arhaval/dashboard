/**
 * Ana sayfadaki üretim panelinin saf katmanı.
 *
 *   pnpm exec tsx scripts/check-production-panel.ts
 *
 * Veritabanına dokunmaz. Asıl sınanan şey karşılaştırma cümlesi: geçen ay
 * sıfırken yüzde yazmak ("+%100") anlamsızdır ama ekranda hata gibi durmaz —
 * sadece yanlış bir başarı hissi verir.
 */

import { changeHint } from '../src/components/dashboard/production-panel';

let passed = 0;
const failures: string[] = [];

function eq(name: string, actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) { passed += 1; return; }
  failures.push(`${name} — beklenen ${JSON.stringify(expected)}, gelen ${JSON.stringify(actual)}`);
}

// ── Normal karşılaştırma ────────────────────────────────────────────────────

eq('artış', changeHint(12, 8, 50), 'geçen ay 8 · +50%');
eq('düşüş', changeHint(6, 10, -40), 'geçen ay 10 · -40%');
eq('değişim yok', changeHint(9, 9, 0), 'geçen ay 9 · 0%');

// ── Sıfır tuzakları ─────────────────────────────────────────────────────────
// Geçen ay sıfırsa yüzde hesaplanamaz; "+%100" yazmak uydurma olur.

eq('geçen ay sıfır, bu ay var', changeHint(5, 0, 100), 'geçen ay hiç yoktu');
eq('ikisi de sıfır', changeHint(0, 0, 0), 'henüz içerik yok');
eq('bu ay sıfır, geçen ay vardı', changeHint(0, 7, -100), 'geçen ay 7 · -100%');

// ── Sonuç ───────────────────────────────────────────────────────────────────

console.log(`\n${passed} kontrol geçti.`);
if (failures.length > 0) {
  console.error(`\n${failures.length} kontrol BAŞARISIZ:`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('Tümü başarılı ✓');
