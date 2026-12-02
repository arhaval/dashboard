/**
 * Katmanı (şeffaf çizim) zeminin üstüne birleştirir.
 *
 * Arhaval görsel sisteminin kalite hattı (gorsel/BENIOKU.md, "Birleştirme"):
 *   1. Çizim teslim boyutundan büyükse mitchell ile küçültülür (sharp, alfa ön
 *      çarpımlı); keskinleştirme YOK (halo bırakıyordu, 30 Kas 2026). Çizim zaten
 *      teslim boyutundaysa yeniden örnekleme yapılmaz.
 *   2. Zemin keskinleştirilmez, böylece gren bozulmaz.
 *   3. Katman zeminin üstüne "over" ile konur, sRGB profiliyle PNG yazılır.
 */

export async function birlestir(katmanPng: Buffer, zeminPng: Buffer, genislik: number, yukseklik: number): Promise<Buffer> {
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
  return sharp(out, { raw: { width: genislik, height: yukseklik, channels: 3 } })
    .withIccProfile('srgb')
    .png({ compressionLevel: 9 })
    .toBuffer();
}
