/**
 * Görsel Stüdyosu komut satırı — panelle AYNI şablon ve AYNI çizim hattı.
 * Claude Code bu komutu kullanır (.claude/skills/gorsel-studyosu/SKILL.md).
 * Oturum gerekmez. Logo kütüphanesini (panelden takıma kaydedilen logolar) .env.local'deki Supabase
 * servis anahtarıyla YALNIZ OKUR; okunamazsa dosya üretmez (iki logo da dosyayla verilmediyse).
 *
 *   pnpm gorsel --liste
 *   pnpm gorsel mac-gunu --takim bbl --rakip sinners --turnuva "RUSH BRNO 2026 · YARI FİNAL" --saat 19.00
 *   pnpm gorsel mac-gunu --takim bbl --rakip-ad "TEAM X" --rakip-logo logo.png --turnuva "..." --saat 21.30 --yayin yok
 *   pnpm gorsel mac-sonucu --mac biten.json --foto kapak.jpg [--takim-logo takim.png] [--rakip-logo rakip.png] [--odak 0,0.35]
 *     (biten.json: arhaval.com /api/gorsel/biten-maclar yanıtı ya da tek maç; birden çok maç varsa --id)
 *     Logo verilmezse panelle aynı sıra: panelin logo kütüphanesi (takıma kayıtlı), depodaki renkli
 *     logo (logoRenk), maçtaki logoUrl (izinli kaynaklar: GORSEL_LOGO_KAYNAKLARI).
 *
 * Seçenekler: --cikti post,post-hd,hikaye (varsayılan: post,hikaye)  --klasor gorsel-cikti
 * Şablon denetimi uyarı verirse dosya yazılmaz ve çıkış kodu 1 olur.
 */

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { GORSEL_CIKTILAR, GORSEL_RAKIPLER, GORSEL_TAKIMLAR, type GorselCikti } from '../src/constants/gorsel';
import { MAC_GUNU_BOS_FORM, RAKIP_YUKLE, macGunuVerisi } from '../src/lib/gorsel/mac-gunu';
import {
  bitenMacListesiSchema, bitenMacSchema, bitenMacOzeti, macSonucuVerisi, rakipLogoKaynagi, takimLogoKaynagi, type LogoKaynagi,
} from '../src/lib/gorsel/mac-sonucu';
import { logoKaynagiGecerli } from '../src/services/gorsel-mac.service';
import { gorselRenderIstekSchema } from '../src/lib/validations/gorsel';
import { gorselRenderService } from '../src/services/gorsel-render.service';
import { gorselTakimLogoService, type KayitliTakimLogosu } from '../src/services/gorsel-takim-logo.service';
import { takimAnahtari } from '../src/lib/gorsel/arhaval-mac';

const LOGO_TURU: Record<string, string> = { '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const FOTO_TURU: Record<string, string> = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

const yaz = (s: string) => process.stdout.write(s + '\n');
const hata = (s: string): never => { process.stderr.write(s + '\n'); process.exit(1); };

function liste() {
  yaz('Takımlar (kadro + fotoğraf hazır):');
  for (const [k, t] of Object.entries(GORSEL_TAKIMLAR)) yaz(`  ${k.padEnd(10)} ${t.ad} — ${(t.oyuncular ?? []).map((o) => o.nick).join(', ')}${t.hdFoto === false ? ' (HD yok)' : ''}`);
  yaz('Rakipler (logo hazır):');
  for (const [k, t] of Object.entries(GORSEL_RAKIPLER)) yaz(`  ${k.padEnd(10)} ${t.ad}`);
  yaz(`Çıktılar: ${Object.keys(GORSEL_CIKTILAR).join(', ')}`);
}

async function logoOku(dosya: string): Promise<string> {
  const tur = LOGO_TURU[path.extname(dosya).toLowerCase()];
  if (!tur) return hata('Rakip logosu PNG, SVG ya da WebP olmalı.');
  return `data:${tur};base64,${(await fs.readFile(dosya)).toString('base64')}`;
}

async function main() {
  const { values: a, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      liste: { type: 'boolean' }, takim: { type: 'string', default: 'bbl' }, rakip: { type: 'string' },
      'rakip-ad': { type: 'string' }, 'rakip-logo': { type: 'string' }, 'takim-logo': { type: 'string' }, turnuva: { type: 'string' },
      saat: { type: 'string' }, yayin: { type: 'string', default: 'var' },
      cikti: { type: 'string', default: 'post,hikaye' }, klasor: { type: 'string', default: 'gorsel-cikti' },
      mac: { type: 'string' }, id: { type: 'string' }, foto: { type: 'string' }, odak: { type: 'string', default: '0.5,0.5' },
    },
  });
  if (a.liste) return liste();
  if (positionals[0] === 'mac-sonucu') return macSonucu(a);
  if ((positionals[0] ?? 'mac-gunu') !== 'mac-gunu') return hata('Şablonlar: mac-gunu, mac-sonucu');
  if (a.yayin !== 'var' && a.yayin !== 'yok') return hata('--yayin var ya da yok olmalı.');

  const ciktilar = a.cikti.split(',').map((c) => c.trim()) as GorselCikti[];
  const bilinmeyen = ciktilar.filter((c) => !(c in GORSEL_CIKTILAR));
  if (bilinmeyen.length) return hata(`Bilinmeyen çıktı: ${bilinmeyen.join(', ')}`);

  const yuklenen = a['rakip-logo'] ? await logoOku(a['rakip-logo']) : null;
  const form = {
    ...MAC_GUNU_BOS_FORM,
    takim: a.takim,
    rakip: yuklenen ? RAKIP_YUKLE : (a.rakip ?? ''),
    rakipAd: a['rakip-ad'] ?? '',
    rakipLogo: yuklenen,
    turnuva: a.turnuva ?? '',
    saat: a.saat ?? '',
    yayin: a.yayin === 'var',
  };
  if (!GORSEL_TAKIMLAR[form.takim]) return hata(`Takım hazır değil: ${form.takim} (pnpm gorsel --liste)`);
  if (ciktilar.includes('post-hd') && GORSEL_TAKIMLAR[form.takim].hdFoto === false) {
    return hata(`${GORSEL_TAKIMLAR[form.takim].ad} fotoğrafları HD için yeterli değil; post-hd çıkarılamaz (post ve hikaye çıkar).`);
  }
  if (!yuklenen && !GORSEL_RAKIPLER[form.rakip]) return hata(`Rakip hazır değil: ${form.rakip || '(boş)'} — --rakip-logo ve --rakip-ad ver.`);

  await fs.mkdir(a.klasor, { recursive: true });
  let basarisiz = false;
  for (const cikti of ciktilar) {
    const donusum = macGunuVerisi({ ...form, format: GORSEL_CIKTILAR[cikti].format });
    if (!donusum.ok) return hata(`Eksik ya da hatalı bilgi:\n- ${donusum.hatalar.join('\n- ')}`);
    const t0 = Date.now();
    const sonuc = await gorselRenderService.render(gorselRenderIstekSchema.parse({ sablon: 'mac-gunu', cikti, veri: donusum.veri }));
    if (!sonuc.ok) {
      basarisiz = true;
      process.stderr.write(`${cikti}: teslim edilmedi\n- ${sonuc.uyarilar.join('\n- ')}\n`);
      continue;
    }
    const yol = path.resolve(a.klasor, sonuc.dosyaAdi);
    await fs.writeFile(yol, sonuc.png);
    yaz(`${yol}  (${Date.now() - t0} ms)`);
  }
  process.exit(basarisiz ? 1 : 0);
}

async function dataUrl(dosya: string, turler: Record<string, string>, ne: string): Promise<string> {
  const tur = turler[path.extname(dosya).toLowerCase()];
  if (!tur) return hata(`${ne} uzantısı desteklenmiyor: ${dosya}`);
  return `data:${tur};base64,${(await fs.readFile(dosya)).toString('base64')}`;
}

/** Maç sonucu + istatistik carousel'ı: 3 dosya (1-Sonuc, 2-Istatistik, 3-Kapanis), sunucu hizasıyla. */
/** Panelin logo kütüphanesi (salt okuma). Servis anahtarı yoksa ya da okunamazsa boş döner ve yazar. */
async function kayitliLogolar(adlar: string[]): Promise<Record<string, KayitliTakimLogosu>> {
  try { process.loadEnvFile(path.resolve('.env.local')); } catch { /* dosya yoksa ortam değişkenleri */ }
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return hata('Logo kütüphanesi okunamadı: .env.local içinde Supabase servis anahtarı yok. İki logoyu da dosyayla ver (--takim-logo, --rakip-logo).');
  }
  // Okunamazsa başka logoyla devam edilmez (kapalı hata): panelle aynı sonucu vermeyen dosya üretilmez.
  try { return await gorselTakimLogoService.getir(adlar); } catch (e) {
    return hata(`Logo kütüphanesi okunamadı (${e instanceof Error ? e.message : String(e)}). İki logoyu da dosyayla ver ya da sonra dene.`);
  }
}

/** Logo: verilen dosya, yoksa takıma kayıtlı, yoksa depodaki yol, yoksa izinli kaynaktan indirilen adres (panelle aynı sıra). */
async function logoBul(dosya: string | undefined, kaynak: LogoKaynagi, ne: string, kayitli?: KayitliTakimLogosu): Promise<string> {
  if (dosya) return dataUrl(dosya, LOGO_TURU, ne);
  if (kayitli) { yaz(`${ne}: kütüphaneden (${kayitli.ad})`); return kayitli.logo; }
  if (!kaynak) return hata(`${ne} yok: maçta logoUrl yok, --${ne === 'Takım logosu' ? 'takim' : 'rakip'}-logo ver.`);
  if (kaynak.tur === 'varlik') return kaynak.yol;
  if (!logoKaynagiGecerli(kaynak.adres)) return hata(`${ne} izinli bir kaynaktan değil: ${kaynak.adres}`);
  const yanit = await fetch(kaynak.adres).catch(() => null);
  const tur = yanit?.headers.get('content-type')?.split(';')[0] ?? '';
  if (!yanit?.ok || !Object.values(LOGO_TURU).includes(tur)) return hata(`${ne} indirilemedi (${kaynak.adres}); dosyayla ver.`);
  return `data:${tur};base64,${Buffer.from(await yanit.arrayBuffer()).toString('base64')}`;
}

async function macSonucu(a: { mac?: string; id?: string; foto?: string; odak: string; 'rakip-logo'?: string; 'takim-logo'?: string; klasor: string; cikti: string }) {
  const [ox, oy] = a.odak.split(',').map(Number);
  if (![ox, oy].every((v) => v >= 0 && v <= 1)) return hata('--odak x,y 0 ile 1 arasında olmalı (ör. 0,0.35)');
  if (!a.mac || !a.foto) return hata('Gerekli: --mac biten.json --foto kapak.jpg [--takim-logo takim.png] [--rakip-logo rakip.png]');
  const ham: unknown = JSON.parse(await fs.readFile(a.mac, 'utf8'));
  const liste = bitenMacListesiSchema.safeParse(ham);
  const maclar = liste.success ? liste.data.maclar : [bitenMacSchema.parse(ham)];
  const mac = a.id ? maclar.find((m) => m.id === a.id || m.hltvMacId === a.id) : maclar.length === 1 ? maclar[0] : undefined;
  if (!mac) return hata(`Maç seçilemedi (${maclar.length} maç var; --id ver): ${maclar.map((m) => `${m.id} ${bitenMacOzeti(m).baslik}`).join(' | ')}`);
  const ozet = bitenMacOzeti(mac);
  // Logo eksikliği engeli, logo dosyası verildiyse kalkar.
  const engeller = ozet.engeller.filter((e) => !(e === 'takim-logo' && a['takim-logo']) && !(e === 'rakip-logo' && a['rakip-logo']));
  if (engeller.length) return hata(`Post hazırlanamaz: ${ozet.kilit}\n- ${engeller.join('\n- ')}`);
  const foto = await dataUrl(a.foto, FOTO_TURU, 'Fotoğraf');
  // Panelle aynı öncelik: verilen dosya > takıma kayıtlı (kütüphane) > depodaki renkli logo > arhaval.com.
  const kutuphane = a['takim-logo'] && a['rakip-logo'] ? {} : await kayitliLogolar([mac.takimlar[0].ad, mac.takimlar[1].ad]);
  const logolar = {
    takim: await logoBul(a['takim-logo'], takimLogoKaynagi(mac), 'Takım logosu', kutuphane[takimAnahtari(mac.takimlar[0].ad)]),
    rakip: await logoBul(a['rakip-logo'], rakipLogoKaynagi(mac), 'Rakip logosu', kutuphane[takimAnahtari(mac.takimlar[1].ad)]),
  };
  await fs.mkdir(a.klasor, { recursive: true });
  let basarisiz = false;
  const ciktilar = a.cikti === 'post,hikaye' ? ['post-hd'] : a.cikti.split(',').map((c) => c.trim());
  // Carousel: 1 sonuç, 2 istatistik (mac-sonucu), 3 kapanış (sabit sayfa; adlar yalnız dosya adında).
  for (const cikti of ciktilar) for (const sayfa of ['sonuc', 'tablo', 'kapanis'] as const) {
    const donusum = macSonucuVerisi(mac, foto, logolar, sayfa === 'kapanis' ? 'sonuc' : sayfa, { x: ox, y: oy });
    if (!donusum.ok) return hata(`Eksik ya da hatalı bilgi:\n- ${donusum.hatalar.join('\n- ')}`);
    const istek = sayfa === 'kapanis'
      ? { sablon: 'kapanis', cikti, veri: { takimlar: donusum.veri.takimlar.map((t) => t.ad) } }
      : { sablon: 'mac-sonucu', cikti, veri: donusum.veri };
    const t0 = Date.now();
    const sonuc = await gorselRenderService.render(gorselRenderIstekSchema.parse(istek));
    if (!sonuc.ok) { basarisiz = true; process.stderr.write(`${sayfa}: teslim edilmedi\n- ${sonuc.uyarilar.join('\n- ')}\n`); continue; }
    const yol = path.resolve(a.klasor, sonuc.dosyaAdi);
    await fs.writeFile(yol, sonuc.png);
    yaz(`${yol}  (${Date.now() - t0} ms)`);
    // YouTube gönderisi (4:5): aynı çizimin kesimi, ikinci dosya.
    if (sonuc.youtube) {
      const ytYol = path.resolve(a.klasor, sonuc.youtube.dosyaAdi);
      await fs.writeFile(ytYol, sonuc.youtube.png);
      yaz(ytYol);
    }
  }
  process.exit(basarisiz ? 1 : 0);
}

main().catch((e: unknown) => hata(e instanceof Error ? (e.stack ?? e.message) : String(e)));
