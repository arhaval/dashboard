/**
 * Sıkıştırmasız (stored) ZIP yazma/okuma. Görsel Stüdyosu bir indirmede birden çok PNG verir
 * (Instagram + YouTube; carousel'da sayfalar): sunucu bir çizimin dosyalarını zip'ler, panel açar,
 * tek tek ya da hepsini tek zip olarak verir. PNG zaten sıkıştırılmış; deflate kazandırmaz.
 * Tarih sabit (1980-01-01): aynı dosyalar aynı zip'i verir. Tarayıcıda ve Node'da çalışır.
 */

export interface ZipDosyasi { ad: string; veri: Uint8Array }

const CRC_TABLO = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(veri: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < veri.length; i++) c = CRC_TABLO[(c ^ veri[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const DOS_TARIH = (0 << 9) | (1 << 5) | 1; // 1980-01-01
const DOS_SAAT = 0;

export function zipYaz(dosyalar: ZipDosyasi[]): Uint8Array<ArrayBuffer> {
  const kodla = new TextEncoder();
  const yerel: Uint8Array[] = [];
  const merkez: Uint8Array[] = [];
  let konum = 0;
  for (const d of dosyalar) {
    const ad = kodla.encode(d.ad), crc = crc32(d.veri), boy = d.veri.length;
    const b = new DataView(new ArrayBuffer(30));
    b.setUint32(0, 0x04034b50, true); b.setUint16(4, 20, true); b.setUint16(6, 0x0800, true); b.setUint16(8, 0, true);
    b.setUint16(10, DOS_SAAT, true); b.setUint16(12, DOS_TARIH, true); b.setUint32(14, crc, true);
    b.setUint32(18, boy, true); b.setUint32(22, boy, true); b.setUint16(26, ad.length, true); b.setUint16(28, 0, true);
    yerel.push(new Uint8Array(b.buffer), ad, d.veri);
    const m = new DataView(new ArrayBuffer(46));
    m.setUint32(0, 0x02014b50, true); m.setUint16(4, 20, true); m.setUint16(6, 20, true); m.setUint16(8, 0x0800, true);
    m.setUint16(10, 0, true); m.setUint16(12, DOS_SAAT, true); m.setUint16(14, DOS_TARIH, true); m.setUint32(16, crc, true);
    m.setUint32(20, boy, true); m.setUint32(24, boy, true); m.setUint16(28, ad.length, true);
    m.setUint32(42, konum, true);
    merkez.push(new Uint8Array(m.buffer), ad);
    konum += 30 + ad.length + boy;
  }
  const merkezBoy = merkez.reduce((t, p) => t + p.length, 0);
  const son = new DataView(new ArrayBuffer(22));
  son.setUint32(0, 0x06054b50, true); son.setUint16(8, dosyalar.length, true); son.setUint16(10, dosyalar.length, true);
  son.setUint32(12, merkezBoy, true); son.setUint32(16, konum, true);
  const parcalar = [...yerel, ...merkez, new Uint8Array(son.buffer)];
  const out = new Uint8Array(parcalar.reduce((t, p) => t + p.length, 0));
  let i = 0;
  for (const p of parcalar) { out.set(p, i); i += p.length; }
  return out;
}

/** zipYaz'ın yazdığı (sıkıştırmasız) zip'i okur. Sıkıştırılmış ya da bozuk girdi hata verir. */
export function zipOku(zip: Uint8Array): ZipDosyasi[] {
  const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const coz = new TextDecoder();
  const out: ZipDosyasi[] = [];
  let i = 0;
  while (i + 4 <= zip.length && v.getUint32(i, true) === 0x04034b50) {
    if (v.getUint16(i + 8, true) !== 0) throw new Error('zip: sıkıştırılmış girdi desteklenmiyor');
    const boy = v.getUint32(i + 18, true), adBoy = v.getUint16(i + 26, true), ekBoy = v.getUint16(i + 28, true);
    const ad = coz.decode(zip.subarray(i + 30, i + 30 + adBoy));
    const bas = i + 30 + adBoy + ekBoy;
    const veri = zip.slice(bas, bas + boy);
    if (crc32(veri) !== v.getUint32(i + 14, true)) throw new Error(`zip: bozuk dosya (${ad})`);
    out.push({ ad, veri });
    i = bas + boy;
  }
  if (!out.length) throw new Error('zip: dosya yok');
  return out;
}
