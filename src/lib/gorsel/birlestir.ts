/**
 * Katmanı (şeffaf çizim) zeminin üstüne birleştirir.
 *
 * Arhaval görsel sisteminin kalite hattı (gorsel/BENIOKU.md, "Birleştirme"):
 *   1. Çizim teslim boyutundan büyükse mitchell ile küçültülür (sharp, alfa ön
 *      çarpımlı); keskinleştirme YOK (halo bırakıyordu, 30 Kas 2026). Çizim zaten
 *      teslim boyutundaysa yeniden örnekleme yapılmaz.
 *   2. Zemin keskinleştirilmez, böylece gren bozulmaz.
 *   3. Katman zeminin üstüne "over" ile konur, sRGB profiliyle PNG yazılır.
 *   4. İsteğe bağlı gren (şablon tanımı `gren`): küçültmeden SONRA, tek renkli, sabit tohumlu (her çizim
 *      aynı gren; altın görsel karşılaştırması bozulmaz).
 */

/** Sabit tohumlu sözde rastgele (mulberry32): gren her çizimde birebir aynı. */
function tohumlu(tohum: number) {
  let a = tohum >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const GREN_TOHUMU = 20261208;

export async function birlestir(katmanPng: Buffer, zeminPng: Buffer, genislik: number, yukseklik: number, secenek: { gren?: number } = {}): Promise<Buffer> {
  // Dinamik: sharp yüklenemezse hata route'ta yakalanıp kullanıcıya gösterilebilsin.
  const { default: sharp } = await import('sharp');
  const n = genislik * yukseklik;
  // Küçültme mitchell çekirdeğiyle, keskinleştirmesiz: lanczos3 + keskinleştirme yazı ve logo kenarlarında
  // açık renkli hale (halo) bırakıyordu; yakınlaştırınca görünüyordu (30 Kas 2026). Çizim teslim boyutundaysa
  // (HD) yeniden örnekleme hiç yapılmaz.
  const katman = await sharp(katmanPng).ensureAlpha().resize(genislik, yukseklik, { kernel: 'mitchell', fit: 'fill' }).raw().toBuffer();
  const zemin = await sharp(zeminPng).removeAlpha().resize(genislik, yukseklik, { fit: 'fill' }).raw().toBuffer();
  const out = Buffer.alloc(n * 3);
  for (let p = 0; p < n; p++) {
    const a = katman[p * 4 + 3] / 255;
    for (let c = 0; c < 3; c++) out[p * 3 + c] = Math.round(zemin[p * 3 + c] * (1 - a) + katman[p * 4 + c] * a);
  }
  if (secenek.gren) {
    const rnd = tohumlu(GREN_TOHUMU), g = secenek.gren;
    for (let p = 0; p < n; p++) {
      const d = Math.round((rnd() * 2 - 1) * g);
      for (let c = 0; c < 3; c++) out[p * 3 + c] = Math.max(0, Math.min(255, out[p * 3 + c] + d));
    }
  }
  return sharp(out, { raw: { width: genislik, height: yukseklik, channels: 3 } })
    .withIccProfile('srgb')
    .png({ compressionLevel: 9 })
    .toBuffer();
}
