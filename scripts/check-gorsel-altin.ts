/**
 * Görsel Stüdyosu: ALTIN GÖRSELLER — maç sonucu carousel'ı onaylanan görselin piksel piksel aynısını
 * üretir ya da hiç üretmez. Sabit veri (fixtures), sabit fotoğraf ve sabit logolarla üç maçın HD
 * sayfaları sunucu çiziminin AYNISIYLA (gorselRenderService.render: hiza + birleştirme) yeniden çizilir
 * ve scripts/fixtures/altin/ altındaki referanslarla ham piksel düzeyinde karşılaştırılır.
 *
 *   pnpm check:gorsel-altin                  → karşılaştır; tek piksel farkı kırmızı
 *   pnpm gorsel:altin-guncelle -- --onay     → referansları yeniden yaz (YALNIZ kullanıcının onayıyla)
 *
 * SÜRÜM KİLİDİ: referans, kaydedildiği tarayıcı (playwright-core'un sabit Chromium'u; PLAYWRIGHT_CHROMIUM_PATH
 * verilmez) ve sharp sürümüyle bağlıdır (altin/surum.json). Sürüm değişirse test kırmızı yanar; güncelleme
 * ancak altın görseller yeni sürümde aynı çıkarsa ya da kullanıcı yeni referansı onaylarsa yapılır.
 * Referans "teslim edilmedi" de olabilir (ör. logo HD için küçük): o zaman beklenen uyarı listesi saklanır.
 */

import { promises as fs, readFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { chromium } from 'playwright-core';
import { bitenMacSchema, macSonucuVerisi, type BitenMac } from '../src/lib/gorsel/mac-sonucu';
import { gorselRenderIstekSchema } from '../src/lib/validations/gorsel';
import { gorselRenderService } from '../src/services/gorsel-render.service';

const FIX = path.join(__dirname, 'fixtures');
const ALTIN = path.join(FIX, 'altin');
const FARK = path.join(__dirname, '..', 'gorsel-altin-fark');
const GUNCELLE = process.argv.includes('--guncelle');
const ONAY = process.argv.includes('--onay');

const dataUrl = (dosya: string, tur: string) => `data:${tur};base64,${readFileSync(path.join(FIX, dosya)).toString('base64')}`;
const mac = (ad: string): BitenMac => bitenMacSchema.parse(JSON.parse(readFileSync(path.join(FIX, ad), 'utf8')));

const MACLAR: { ad: string; mac: BitenMac; logolar: { takim: string; rakip: string } }[] = [
  { ad: 'aurora-1win', mac: mac('biten-mac-aurora-1win.json'), logolar: { takim: 'takimlar/aurora/logo-renk.png', rakip: dataUrl('logolar/1win.svg', 'image/svg+xml') } },
  { ad: 'fut-mouz', mac: mac('biten-mac-fut-mouz.json'), logolar: { takim: 'takimlar/fut/logo-renk.png', rakip: dataUrl('logolar/mouz.svg', 'image/svg+xml') } },
  { ad: 'ef-flyquest', mac: mac('biten-mac-ef-flyquest.json'), logolar: { takim: 'takimlar/ef/logo-renk.png', rakip: dataUrl('logolar/flyquest.png', 'image/png') } },
];
const FOTO = dataUrl('altin/kapak.jpg', 'image/jpeg');
const CIKTI = 'post-hd';

type Sonuc = { ok: true; png: Buffer } | { ok: false; uyarilar: string[] };

async function surumler() {
  const t = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined });
  const tarayici = t.version();
  await t.close();
  return { tarayici, sharp: sharp.versions.sharp, platform: process.platform };
}

async function ciz(): Promise<Map<string, Sonuc>> {
  const sonuc = new Map<string, Sonuc>();
  for (const m of MACLAR) {
    for (const sayfa of ['sonuc', 'tablo'] as const) {
      const d = macSonucuVerisi(m.mac, FOTO, m.logolar, sayfa);
      if (!d.ok) { sonuc.set(`${m.ad}-${sayfa}`, { ok: false, uyarilar: d.hatalar }); continue; }
      const r = await gorselRenderService.render(gorselRenderIstekSchema.parse({ sablon: 'mac-sonucu', cikti: CIKTI, veri: d.veri }));
      sonuc.set(`${m.ad}-${sayfa}`, r.ok ? { ok: true, png: r.png } : { ok: false, uyarilar: r.uyarilar });
    }
  }
  // Kapanış maçtan bağımsız (adlar yalnız dosya adında): tek referans.
  const k = await gorselRenderService.render(gorselRenderIstekSchema.parse({ sablon: 'kapanis', cikti: CIKTI, veri: {} }));
  sonuc.set('kapanis', k.ok ? { ok: true, png: k.png } : { ok: false, uyarilar: k.uyarilar });
  return sonuc;
}

const ham = async (png: Buffer) => sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });

async function main() {
  const surum = await surumler();
  const cizim = await ciz();

  if (GUNCELLE) {
    if (!ONAY) { console.error('Altın görseller yalnız kullanıcının onayıyla güncellenir: pnpm gorsel:altin-guncelle -- --onay'); process.exit(1); }
    await fs.mkdir(ALTIN, { recursive: true });
    const reddedilen: Record<string, string[]> = {};
    for (const [ad, s] of cizim) {
      await fs.rm(path.join(ALTIN, `${ad}.png`), { force: true });
      if (s.ok) await fs.writeFile(path.join(ALTIN, `${ad}.png`), s.png); else reddedilen[ad] = s.uyarilar;
    }
    await fs.writeFile(path.join(ALTIN, 'surum.json'), JSON.stringify({ ...surum, cikti: CIKTI, reddedilen }, null, 2) + '\n');
    console.log(`Altın görseller yazıldı (${cizim.size}); ${surum.tarayici}, sharp ${surum.sharp}, ${surum.platform}`);
    process.exit(0);
  }

  const kayit = JSON.parse(await fs.readFile(path.join(ALTIN, 'surum.json'), 'utf8')) as { tarayici: string; sharp: string; platform: string; reddedilen: Record<string, string[]> };
  const hatalar: string[] = [];
  for (const k of ['tarayici', 'sharp', 'platform'] as const) {
    if (kayit[k] !== surum[k]) hatalar.push(`sürüm kilidi: ${k} ${kayit[k]} → ${surum[k]} (altın görseller bu sürümle kaydedildi; güncelleme yalnız onayla)`);
  }
  await fs.rm(FARK, { recursive: true, force: true });
  let gecen = 0;
  for (const [ad, s] of cizim) {
    const beklenenRed = kayit.reddedilen[ad];
    if (beklenenRed) {
      if (s.ok) hatalar.push(`${ad}: referans teslim edilmedi, şimdi dosya üretildi`);
      else if (JSON.stringify(s.uyarilar) !== JSON.stringify(beklenenRed)) hatalar.push(`${ad}: uyarılar değişti ${JSON.stringify(beklenenRed)} → ${JSON.stringify(s.uyarilar)}`);
      else gecen++;
      continue;
    }
    if (!s.ok) { hatalar.push(`${ad}: teslim edilmedi (${s.uyarilar.join('; ')})`); continue; }
    const [a, b] = await Promise.all([ham(s.png), ham(await fs.readFile(path.join(ALTIN, `${ad}.png`)))]);
    if (a.info.width !== b.info.width || a.info.height !== b.info.height) { hatalar.push(`${ad}: boyut ${b.info.width}×${b.info.height} → ${a.info.width}×${a.info.height}`); continue; }
    let farkli = 0;
    for (let i = 0; i < a.data.length; i += 4) if (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2] || a.data[i + 3] !== b.data[i + 3]) farkli++;
    if (farkli) {
      await fs.mkdir(FARK, { recursive: true });
      await fs.writeFile(path.join(FARK, `${ad}.png`), s.png);
      hatalar.push(`${ad}: ${farkli} piksel farklı (yeni çizim: gorsel-altin-fark/${ad}.png)`);
    } else gecen++;
  }
  if (hatalar.length) { console.error(`✗ altın görseller: ${hatalar.length} hata, ${gecen} geçti\n- ${hatalar.join('\n- ')}`); process.exit(1); }
  console.log(`✓ altın görseller birebir (${gecen}); ${surum.tarayici}, sharp ${surum.sharp}`);
  process.exit(0);
}

main().catch((e: unknown) => { console.error(e); process.exit(1); });
