/**
 * Görsel Stüdyosu: beyaz tek renk takım logosundan renkli sürüm (maç sonucu carousel'ının beyaz
 * kutuları için, `GorselTakim.logoRenk`). Beyaz siluetin alfası aynen kalır, renk tek ton
 * (takımın arhaval.com'daki Team.primaryColor'ı). Boyut değişmez, yeniden örnekleme yapılmaz.
 *
 *   pnpm tsx scripts/gorsel-logo-renk.ts gorsel/takimlar/bbl/logo.png "#c09010" gorsel/takimlar/bbl/logo-renk.png
 *
 * Renk uydurulmaz: arhaval.com'da primaryColor boşsa ya da yanlışsa önce orada düzeltilir.
 */

import sharp from 'sharp';

async function main() {
  const [giris, renk, cikis] = process.argv.slice(2);
  if (!giris || !cikis || !/^#[0-9a-f]{6}$/i.test(renk ?? '')) {
    console.error('Kullanım: pnpm tsx scripts/gorsel-logo-renk.ts <beyaz-logo.png> "#RRGGBB" <logo-renk.png>');
    process.exit(1);
  }
  const { data, info } = await sharp(giris).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(renk.slice(i, i + 2), 16));
  const out = Buffer.alloc(info.width * info.height * 4);
  for (let p = 0; p < info.width * info.height; p++) {
    // Beyaz siluet: renk tek ton, alfa kaynaktan; kenar yumuşatması (antialias) alfada kalır.
    out[p * 4] = r; out[p * 4 + 1] = g; out[p * 4 + 2] = b; out[p * 4 + 3] = data[p * info.channels + 3];
  }
  await sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } })
    .withIccProfile('srgb').png({ compressionLevel: 9 }).toFile(cikis);
  console.log(`${cikis}  ${info.width}×${info.height}  ${renk}`);
}

main().catch((e: unknown) => { console.error(e); process.exit(1); });
