/**
 * Görsel Stüdyosu logo vektörleştirmesinin Node tarafı: OpenCV.js yükleme, PNG okuma, SVG'yi
 * orijinal boyutta çizip karşılaştırma. YALNIZ komut satırı ve testler kullanır (sharp + 10 MB wasm;
 * panele ve Vercel işlevlerine girmez). Kural ve gerekçe: `logo-vektor.ts`.
 */

import sharp from 'sharp';
import {
  hdGerekenGenislik, hdIcinYeterli, karsilastir, paletCikar, svgYaz, vektorlestir,
  type Karsilastirma, type OpenCv, type Rgba,
} from './logo-vektor';

let cvSozu: Promise<{ cv: OpenCv }> | null = null;

/**
 * OpenCV.js (wasm) bir kez yüklenir. Emscripten modülünün kendi `then`'i var: modül bir Promise'ten
 * döndürülürse Promise onu sonsuza dek "çözmeye" çalışır; yüklenince `then` silinir.
 */
export async function opencvYukle(): Promise<OpenCv> {
  cvSozu ??= new Promise((tamam) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- emscripten modülü CJS
    const cv = require('@techstark/opencv-js');
    const hazir = () => { delete cv.then; tamam({ cv }); };
    if (cv.Mat) hazir(); else cv.onRuntimeInitialized = hazir;
  });
  return (await cvSozu).cv;
}

export async function rgbaOku(girdi: Buffer | string): Promise<Rgba> {
  const { data, info } = await sharp(girdi).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { genislik: info.width, yukseklik: info.height, veri: new Uint8Array(data.buffer, data.byteOffset, data.length) };
}

/** SVG'yi verilen boyutta (librsvg) çizer. */
export async function svgCiz(svg: string): Promise<Rgba> {
  return rgbaOku(Buffer.from(svg));
}

export type LogoKarari =
  | { durum: 'yeterli'; genislik: number; yukseklik: number; gereken: number }
  | { durum: 'duz-degil'; genislik: number; yukseklik: number; gereken: number; sebep: string }
  | { durum: 'reddedildi'; genislik: number; yukseklik: number; gereken: number; olcum: Karsilastirma; svg: string }
  | { durum: 'kabul'; genislik: number; yukseklik: number; gereken: number; olcum: Karsilastirma; svg: string };

/**
 * Tek logo için bütün süreç: HD'ye yetiyorsa dokunulmaz; düz renkli değilse vektör denenmez;
 * vektör orijinal boyutta çizilip karşılaştırılır, yalnız eşiği geçen kabul edilir.
 * `zorla`: HD'ye yetse de dene (test ve ölçüm için).
 */
export async function logoyuVektorlestir(png: Buffer | string, secenek: { zorla?: boolean } = {}): Promise<LogoKarari> {
  const g = await rgbaOku(png);
  const boyut = { genislik: g.genislik, yukseklik: g.yukseklik, gereken: Math.ceil(hdGerekenGenislik(g.genislik, g.yukseklik)) };
  if (!secenek.zorla && hdIcinYeterli(g.genislik, g.yukseklik)) return { durum: 'yeterli', ...boyut };
  const palet = paletCikar(g);
  if (!palet.duzRenkli) return { durum: 'duz-degil', ...boyut, sebep: palet.sebep ?? 'düz renkli değil' };
  const cv = await opencvYukle();
  const katmanlar = vektorlestir(cv, g, palet.renkler);
  const cizim = await svgCiz(svgYaz(katmanlar, g.genislik, g.yukseklik, 1));
  const olcum = karsilastir(g, cizim);
  const svg = svgYaz(katmanlar, g.genislik, g.yukseklik);
  return olcum.kabul ? { durum: 'kabul', ...boyut, olcum, svg } : { durum: 'reddedildi', ...boyut, olcum, svg };
}
