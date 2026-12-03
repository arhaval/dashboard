/**
 * iOS açılış ekranlarını üretir: public/splash/*.png
 * Kullanım: pnpm splash
 * Cihaz listesi ve renk: src/constants/pwa-splash.ts
 */
import sharp from 'sharp';
import path from 'node:path';
import { mkdir } from 'node:fs/promises';
import {
  SPLASH_BACKGROUND,
  SPLASH_DEVICES,
  SPLASH_LOGO_SIZE,
  splashFileName,
} from '../src/constants/pwa-splash';

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'public', 'splash');
const LOGO = path.join(ROOT, 'public', 'logo.png');

async function main() {
  await mkdir(OUT, { recursive: true });
  for (const d of SPLASH_DEVICES) {
    const w = d.width * d.ratio;
    const h = d.height * d.ratio;
    const logoPx = SPLASH_LOGO_SIZE * d.ratio;
    const logo = await sharp(LOGO).resize(logoPx, logoPx, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).toBuffer();
    await sharp({ create: { width: w, height: h, channels: 3, background: SPLASH_BACKGROUND } })
      .composite([{ input: logo, left: Math.round((w - logoPx) / 2), top: Math.round((h - logoPx) / 2) }])
      .png({ compressionLevel: 9, palette: true })
      .toFile(path.join(OUT, splashFileName(d)));
    process.stdout.write(`${splashFileName(d)}\n`);
  }
}

main().catch((e) => {
  process.stderr.write(String(e) + '\n');
  process.exit(1);
});
