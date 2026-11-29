/**
 * Görsel Stüdyosu: arhaval.com biten maç verisi → maç sonucu carousel verisi dönüşümünün
 * deterministik doğrulaması. Ağa ve veritabanına dokunmaz.
 *
 *   pnpm exec tsx scripts/check-gorsel-sonuc.ts
 *
 * Asıl sınanan şey postta YANLIŞ sayı çıkmaması: HLTV yazımı (ADR, KAST, swing, rating),
 * rating sırası, harita/seri tutarlılığı, büyük harf kuralı ve eksik veride postun kilitlenmesi.
 * Fikstür: EF 2-0 Lynn Vision, PGL Major Singapore 2026 Stage 2 (HLTV 2400603), HLTV'den birebir.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { bicim, bitenMacOzeti, bitenMacSchema, macSonucuVerisi } from '../src/lib/gorsel/mac-sonucu';

let passed = 0;
const failures: string[] = [];
function eq(name: string, actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) { passed += 1; return; }
  failures.push(`${name} — beklenen ${JSON.stringify(expected)}, gelen ${JSON.stringify(actual)}`);
}

const fikstur = bitenMacSchema.parse(JSON.parse(readFileSync(path.join(__dirname, 'fixtures/biten-mac-ef-lynn.json'), 'utf8')));
const FOTO = 'data:image/jpeg;base64,AAAA', LOGO = 'data:image/png;base64,AAAA';

// HLTV yazımı
eq('adr bir ondalık', bicim.adr(115), '115.0');
eq('kast yüzde', bicim.kast(87.1), '87.1%');
eq('swing artı', bicim.swing(7.66), '+7.66%');
eq('swing eksi', bicim.swing(-0.66), '-0.66%');
eq('swing sıfır', bicim.swing(0.001), '0.00%');
eq('rating iki ondalık', bicim.rating(1.7), '1.70');

const d = macSonucuVerisi(fikstur, FOTO, LOGO, 'tablo', { x: 0, y: 0.35 });
eq('dönüşüm geçer', d.ok, true);
if (d.ok) {
  const [ef, lv] = d.veri.takimlar;
  eq('takım adı İngilizce büyük harf (noktasız I)', ef.ad, 'ETERNAL FIRE');
  eq('rakip adı', lv.ad, 'LYNN VISION');
  eq('ilk satır', ef.oyuncular[0], { nick: 'Kvem', ulke: 'ua', kd: '30-17', adr: '115.0', kast: '87.1%', swing: '+7.66%', rating: '1.83' });
  eq('son satır', lv.oyuncular[4], { nick: 'EmiliaQAQ', ulke: 'cn', kd: '7-25', adr: '32.6', kast: '48.4%', swing: '-7.80%', rating: '0.35' });
  eq('haritalar', d.veri.haritalar, [{ ad: 'ANCIENT', skor: [13, 3] }, { ad: 'DUST2', skor: [13, 2] }]);
  eq('seri skoru', d.veri.skor, [2, 0]);
  eq('turnuva (Arhaval yazımı)', d.veri.turnuva, 'SINGAPUR MAJOR STAGE 2');
  eq('aşama + BO', d.veri.asama, '3. TUR · BO3');
  eq('odak', d.veri.odak, { x: 0, y: 0.35 });
}

// Eksik veride post kilitlenir
const eksik = { ...fikstur, eksikler: ['swing eksik'], hazir: false };
eq('eksik veri engeli', bitenMacOzeti(eksik).engeller.includes('swing eksik'), true);
const bozuk = { ...fikstur, takimlar: [{ ...fikstur.takimlar[0], oyuncular: fikstur.takimlar[0].oyuncular.slice(0, 4) }, fikstur.takimlar[1]] as typeof fikstur.takimlar };
eq('4 oyuncu reddedilir', macSonucuVerisi(bozuk, FOTO, LOGO, 'tablo').ok, false);
const yabanci = { ...fikstur, takimlar: [{ ...fikstur.takimlar[0], ad: 'Sangal', slug: 'sangal' }, fikstur.takimlar[1]] as typeof fikstur.takimlar };
eq('renkli logosu olmayan takım engellenir', bitenMacOzeti(yabanci).engeller.some((e) => e.includes('renkli logosu')), true);

if (failures.length) { console.error(`✗ ${failures.length} hata, ${passed} geçti\n- ${failures.join('\n- ')}`); process.exit(1); }
console.log(`✓ ${passed} kontrol geçti`);
