/**
 * Görsel Stüdyosu: HD'ye yetmeyen düz renkli takım logolarını vektöre çevirir, orijinalle
 * karşılaştırır, kabul edilenleri (istenirse) takımın kalıcı logo kütüphanesine kaydeder.
 * Kural ve eşikler: src/lib/gorsel/logo-vektor.ts. Testi: pnpm check:gorsel-logo-vektor.
 *
 *   pnpm gorsel:logo-vektor --takim "1win=logo.png" --takim "Legacy=https://…supabase.co/…-n464.png" [--cikti klasor] [--kaydet]
 *
 * `--takim AD=KAYNAK`: AD arhaval.com'daki takım adı (kütüphane anahtarı bundan çıkar, takimAnahtari);
 * KAYNAK yerel PNG ya da izinli kaynaktan (GORSEL_LOGO_KAYNAKLARI) https adresi. Aynı takım birden
 * çok kez verilirse ilk KABUL edilen kaynak kullanılır (en iyi kopyayı önce yazın).
 * `--cikti`: SVG'ler ve rapor (rapor.json) buraya yazılır (varsayılan: gorsel-cikti/logo-vektor).
 * `--kaydet`: kabul edilen SVG'ler gorsel_takim_logolari'na yazılır (.env.local'daki servis anahtarı).
 *   Veritabanına yazar; önce --kaydet olmadan çalıştırıp raporu ve SVG'leri inceleyin.
 *
 * Kabul edilmeyen logo için vektör kullanılmaz: panel "logo kaynağı küçük" der, ekip logo yükler.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { config } from 'dotenv';
import { GORSEL_LOGO_KAYNAKLARI } from '../src/constants/gorsel';
import { logoyuVektorlestir, type LogoKarari } from '../src/lib/gorsel/logo-vektor-node';
import { VEKTOR_OLCEK } from '../src/lib/gorsel/logo-vektor';

interface Girdi { ad: string; kaynak: string }

function argumanlar(argv: string[]) {
  const takimlar: Girdi[] = [];
  let cikti = 'gorsel-cikti/logo-vektor', kaydet = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--kaydet') kaydet = true;
    else if (a === '--cikti') cikti = argv[++i];
    else if (a === '--takim') {
      const v = argv[++i] ?? '', j = v.indexOf('=');
      if (j < 1) throw new Error(`--takim "AD=KAYNAK" bekleniyor: ${v}`);
      takimlar.push({ ad: v.slice(0, j).trim(), kaynak: v.slice(j + 1).trim() });
    } else throw new Error(`Bilinmeyen argüman: ${a}`);
  }
  if (takimlar.length === 0) throw new Error('En az bir --takim gerekli');
  return { takimlar, cikti, kaydet };
}

async function oku(kaynak: string): Promise<Buffer> {
  if (!/^https?:\/\//.test(kaynak)) return readFileSync(kaynak);
  const url = new URL(kaynak);
  if (url.protocol !== 'https:' || !GORSEL_LOGO_KAYNAKLARI.some((d) => d.test(url.hostname))) throw new Error(`İzinli kaynak değil: ${url.hostname}`);
  const yanit = await fetch(url);
  if (!yanit.ok) throw new Error(`${yanit.status} ${kaynak}`);
  return Buffer.from(await yanit.arrayBuffer());
}

const dosyaAdi = (ad: string) => ad.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'takim';

function satir(ad: string, kaynak: string, k: LogoKarari | { durum: 'hata'; hata: string }): string {
  const boyut = 'genislik' in k ? `${k.genislik}×${k.yukseklik} (HD için ${k.gereken} gerekir)` : '';
  const olcum = 'olcum' in k ? ` · ortalama fark ${k.olcum.ortalama.toFixed(3)}, 128+ fark ${k.olcum.buyukFark}/${k.olcum.murekkep} px` : '';
  const ek = 'sebep' in k ? ` · ${k.sebep}` : 'hata' in k ? ` · ${k.hata}` : '';
  return `${ad.padEnd(18)} ${k.durum.padEnd(10)} ${boyut}${olcum}${ek}  ← ${path.basename(kaynak)}`;
}

async function main() {
  const { takimlar, cikti, kaydet } = argumanlar(process.argv.slice(2));
  mkdirSync(cikti, { recursive: true });
  const kabul = new Map<string, { svg: string; genislik: number; yukseklik: number }>();
  const rapor: Array<Record<string, unknown>> = [];

  for (const { ad, kaynak } of takimlar) {
    if (kabul.has(ad)) continue;
    let karar: LogoKarari | { durum: 'hata'; hata: string };
    try { karar = await logoyuVektorlestir(await oku(kaynak)); } catch (e) { karar = { durum: 'hata', hata: e instanceof Error ? e.message : String(e) }; }
    console.log(satir(ad, kaynak, karar));
    const { svg, ...ozet } = karar as LogoKarari & { svg?: string };
    rapor.push({ ad, kaynak, ...ozet });
    if (svg) writeFileSync(path.join(cikti, `${dosyaAdi(ad)}-${karar.durum}.svg`), svg);
    if (karar.durum === 'kabul') kabul.set(ad, { svg: karar.svg, genislik: karar.genislik * VEKTOR_OLCEK, yukseklik: karar.yukseklik * VEKTOR_OLCEK });
  }
  writeFileSync(path.join(cikti, 'rapor.json'), JSON.stringify(rapor, null, 2));

  const adlar = [...new Set(takimlar.map((t) => t.ad))];
  const olmayan = adlar.filter((a) => !kabul.has(a) && !rapor.some((r) => r.ad === a && r.durum === 'yeterli'));
  console.log(`\nKabul: ${[...kabul.keys()].join(', ') || '—'}`);
  console.log(`Vektöre çevrilemeyen (HD için elle logo gerekir): ${olmayan.join(', ') || '—'}`);

  if (!kaydet) { console.log(`\nKayıt yapılmadı (--kaydet yok). SVG'ler ve rapor: ${cikti}`); return; }
  config({ path: '.env.local' });
  const { gorselTakimLogoService } = await import('../src/services/gorsel-takim-logo.service');
  for (const [ad, k] of kabul) {
    const sonuc = await gorselTakimLogoService.kaydet(ad, `data:image/svg+xml;base64,${Buffer.from(k.svg).toString('base64')}`, null, { genislik: k.genislik, yukseklik: k.yukseklik });
    console.log(sonuc.ok ? `kaydedildi: ${ad} → ${sonuc.anahtar}` : `KAYDEDİLEMEDİ: ${ad} — ${sonuc.hata}`);
  }
}

main().catch((e: unknown) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
