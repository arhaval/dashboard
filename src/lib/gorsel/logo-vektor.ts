/**
 * Görsel Stüdyosu: HD'ye yetmeyen DÜZ RENKLİ takım logosunu vektöre çevirir ve sonucu orijinalle
 * piksel piksel karşılaştırır. Kabul edilmeyen vektör kullanılmaz; logo asla büyütülmez.
 *
 * Saf modül: OpenCV (`cv`) dışarıdan verilir, dosya/ağ/sharp yok. Node tarafı (OpenCV yükleme, PNG
 * okuma, SVG'yi çizme) `logo-vektor-node.ts`'te; komut `scripts/gorsel-logo-vektor.ts`.
 *
 * Neden komut satırı (panel değil): OpenCV'nin wasm paketi ~10 MB; Vercel işlevine ve panel
 * paketine girmez, sharp da yalnız çizim ucuna paketleniyor. Vektör takım başına BİR KEZ üretilir
 * ve takımın kalıcı logo kütüphanesine (gorsel_takim_logolari) yazılır; sonraki maçlarda kendiliğinden gelir.
 *
 * Yöntem (2 Ara 2026):
 *  1. Palet: kenar yumuşatması dışındaki (komşularıyla aynı renkte) opak pikseller. Az sayıda renk
 *     bütün iç alanı karşılamıyorsa logo düz renkli değildir (gölge, geçiş, fotoğraf) → vektör yok.
 *  2. Katmanlar üst üste: önce alfa (bütün siluet, dış kenar rengiyle), sonra her renk kendinden
 *     sonrakilerle birlikte ("yığma": komşu katmanlar arasında kıl payı boşluk kalmaz). Kenar
 *     pikselinin iki renk arasındaki payı izdüşümle bulunur; yumuşak harita 8 kat büyütülür, 0,5'te
 *     eşiklenir, `findContours` + `approxPolyDP` ile çokgene çevrilir.
 *  3. Karşılaştırma: SVG orijinal boyutta çizilir, ön çarpılmış RGBA farkı ölçülür.
 */

/** OpenCV.js'in burada kullanılan parçası (tip denetimi için dar arayüz). */
/* eslint-disable @typescript-eslint/no-explicit-any -- OpenCV.js tipsiz bir emscripten modülü */
export type OpenCv = any;
/* eslint-enable @typescript-eslint/no-explicit-any */

/** 4 kanallı (RGBA) ham görüntü. */
export interface Rgba {
  genislik: number;
  yukseklik: number;
  veri: Uint8Array;
}

export type Renk = [number, number, number];

/** Vektörün izlendiği ölçek (kullanıcı kuralı: 8x). */
export const VEKTOR_OLCEK = 8;
/** approxPolyDP toleransı, 8x ölçekte piksel (orijinalde 1/16 px). */
const CIZGI_TOLERANSI = 0.5;

/**
 * Şablonun logo kutuları (CSS px): 1. sayfa skor paneli en çok 190×120, 2. sayfa şerit 96×52.
 * HD'de kaynak, gösterimin 4 katı olmalı (`mac-sonucu.html`, "logo kaynağı küçük").
 */
export const LOGO_KUTULARI: ReadonlyArray<{ w: number; h: number }> = [{ w: 190, h: 120 }, { w: 96, h: 52 }];
export const HD_KAT = 4;

/** Logo en büyük kutuya sığdırıldığında HD için gereken kaynak genişliği (en kötü durum). */
export function hdGerekenGenislik(genislik: number, yukseklik: number): number {
  const ar = genislik / yukseklik;
  return Math.max(...LOGO_KUTULARI.map((k) => HD_KAT * Math.min(k.w, k.h * ar)));
}

export function hdIcinYeterli(genislik: number, yukseklik: number): boolean {
  return genislik >= hdGerekenGenislik(genislik, yukseklik) - 1e-9;
}

// ─── 1. Palet ────────────────────────────────────────────────────────────────

/** İç piksel sayılmak için alfa alt sınırı. */
const OPAK = 250;
/** Bir rengin palete girmesi için iç alanın en az bu kadarını kaplaması gerekir. */
const RENK_ESIK_ORANI = 0.002;
/** Paletteki iki renk bu uzaklıktan yakınsa tek renk sayılır (sRGB 0–255, Öklid). */
const RENK_BIRLESTIR = 16;
/** İç pikselin palet rengine en çok bu kadar uzak olmasına izin verilir. */
const RENK_TOLERANSI = 12;
/** İç piksellerin en az bu kadarı palete oturmalı; değilse geçiş/gölge var demektir. */
const PALET_KAPSAMA = 0.995;
/** Düz renkli sayılacak logonun en çok renk sayısı. */
export const AZAMI_RENK = 6;

export interface PaletSonucu {
  duzRenkli: boolean;
  /** Katman sırasıyla: [0] siluetin (dış kenarın) rengi, sonra iç alana göre çoktan aza. */
  renkler: Renk[];
  sebep?: string;
}

const uzaklik2 = (a: Renk, b: Renk) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

export function paletCikar(g: Rgba): PaletSonucu {
  const { genislik: W, yukseklik: H, veri: d } = g;
  const sayac = new Map<number, number>();
  let ic = 0;
  const anahtar = (i: number) => (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = (y * W + x) * 4;
      if (d[i + 3] < OPAK) continue;
      const k = anahtar(i);
      // Kenar yumuşatması pikselleri (komşusu farklı renk ya da saydam) palete oy vermez.
      const komsular = [i - 4, i + 4, i - W * 4, i + W * 4];
      if (komsular.some((j) => d[j + 3] < OPAK || anahtar(j) !== k)) continue;
      ic += 1;
      sayac.set(k, (sayac.get(k) ?? 0) + 1);
    }
  }
  if (ic === 0) return { duzRenkli: false, renkler: [], sebep: 'düz renkli iç alan yok (renk geçişi, gölge, yarı saydamlık ya da çok ince çizgi)' };

  const adaylar = [...sayac.entries()].sort((a, b) => b[1] - a[1]);
  const renkler: Array<{ renk: Renk; sayi: number }> = [];
  for (const [k, n] of adaylar) {
    if (n < ic * RENK_ESIK_ORANI) break;
    const renk: Renk = [(k >> 16) & 255, (k >> 8) & 255, k & 255];
    const yakin = renkler.find((r) => uzaklik2(r.renk, renk) < RENK_BIRLESTIR ** 2);
    if (yakin) yakin.sayi += n; else renkler.push({ renk, sayi: n });
  }
  let oturan = 0;
  for (const [k, n] of adaylar) {
    const renk: Renk = [(k >> 16) & 255, (k >> 8) & 255, k & 255];
    if (renkler.some((r) => uzaklik2(r.renk, renk) <= RENK_TOLERANSI ** 2)) oturan += n;
  }
  const kapsama = oturan / ic;
  const liste = renkler.map((r) => r.renk);
  if (renkler.length > AZAMI_RENK) return { duzRenkli: false, renkler: liste, sebep: `${renkler.length} renk (en çok ${AZAMI_RENK})` };
  if (kapsama < PALET_KAPSAMA) return { duzRenkli: false, renkler: liste, sebep: `renk geçişi/gölge var (iç alanın %${((1 - kapsama) * 100).toFixed(1)}'i palete oturmuyor)` };

  // Siluet rengi: saydamlığa komşu opak piksellerde en sık görülen palet rengi (1win: siyah çizgi).
  const kenar = new Array<number>(liste.length).fill(0);
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = (y * W + x) * 4;
      if (d[i + 3] < OPAK) continue;
      if (![i - 4, i + 4, i - W * 4, i + W * 4].some((j) => d[j + 3] < 128)) continue;
      kenar[enYakin(liste, [d[i], d[i + 1], d[i + 2]])[0]] += 1;
    }
  }
  const ilk = kenar.indexOf(Math.max(...kenar));
  return { duzRenkli: true, renkler: [liste[ilk], ...liste.filter((_, j) => j !== ilk)] };
}

/** En yakın iki palet renginin sırası. */
function enYakin(palet: Renk[], p: Renk): [number, number] {
  let a = -1, b = -1, da = Infinity, db = Infinity;
  for (let j = 0; j < palet.length; j++) {
    const u = uzaklik2(palet[j], p);
    if (u < da) { b = a; db = da; a = j; da = u; } else if (u < db) { b = j; db = u; }
  }
  return [a, b];
}

// ─── 2. Vektör ───────────────────────────────────────────────────────────────

export interface VektorKatmani {
  renk: Renk;
  /** SVG yol verisi, orijinal piksel biriminde. */
  d: string;
}

/**
 * Her katmanın yumuşak haritası (0–1, orijinal boyut). Katman k = alfa × (k ve sonraki renklerin payı).
 * Kenar pikseli iki renk arasında doğrusal karışım sayılır; pay en yakın iki palet rengine izdüşümle bulunur.
 */
export function katmanHaritalari(g: Rgba, palet: Renk[]): Float32Array[] {
  const n = g.genislik * g.yukseklik, d = g.veri;
  const haritalar = palet.map(() => new Float32Array(n));
  for (let p = 0; p < n; p++) {
    const a = d[p * 4 + 3] / 255;
    if (a === 0) continue;
    const pay = new Float32Array(palet.length);
    if (palet.length === 1) pay[0] = 1;
    else {
      const c: Renk = [d[p * 4], d[p * 4 + 1], d[p * 4 + 2]];
      const [i, j] = enYakin(palet, c);
      const ci = palet[i], cj = palet[j];
      const ab = uzaklik2(ci, cj);
      const t = ab === 0 ? 1 : Math.min(1, Math.max(0, ((c[0] - cj[0]) * (ci[0] - cj[0]) + (c[1] - cj[1]) * (ci[1] - cj[1]) + (c[2] - cj[2]) * (ci[2] - cj[2])) / ab));
      pay[i] = t; pay[j] = 1 - t;
    }
    // Yığma: k. katman k ve sonraki renklerin toplam payı; 0. katman bütün siluet (alfa).
    let birikim = 0;
    for (let k = palet.length - 1; k >= 0; k--) {
      birikim += pay[k];
      haritalar[k][p] = k === 0 ? a : a * birikim;
    }
  }
  return haritalar;
}

/**
 * Yumuşak haritayı 8 kat büyütür (bikübik: doğrusala göre köşeler daha az yuvarlanır; 16 logoda
 * ortalama fark her logoda daha düşük çıktı), 0,5'te eşikler ve sınırlarını SVG yoluna çevirir.
 */
export function haritayiIzle(cv: OpenCv, harita: Float32Array, W: number, H: number, olcek = VEKTOR_OLCEK): string {
  const kaynak = cv.matFromArray(H, W, cv.CV_32FC1, Array.from(harita));
  const buyuk = new cv.Mat(), ikili = new cv.Mat(), sekiz = new cv.Mat();
  const konturlar = new cv.MatVector(), hiyerarsi = new cv.Mat();
  try {
    cv.resize(kaynak, buyuk, new cv.Size(W * olcek, H * olcek), 0, 0, cv.INTER_CUBIC);
    cv.threshold(buyuk, ikili, 0.5, 255, cv.THRESH_BINARY);
    ikili.convertTo(sekiz, cv.CV_8U);
    cv.findContours(sekiz, konturlar, hiyerarsi, cv.RETR_LIST, cv.CHAIN_APPROX_NONE);
    const parcalar: string[] = [];
    for (let k = 0; k < konturlar.size(); k++) {
      const kontur = konturlar.get(k), yaklasik = new cv.Mat();
      try {
        cv.approxPolyDP(kontur, yaklasik, CIZGI_TOLERANSI, true);
        const v = yaklasik.data32S as Int32Array;
        if (v.length < 6) continue;
        // Büyük pikselin merkezi → orijinal birim (resize merkez hizalı). Kontur sınır piksellerinin
        // merkezinden geçer; alan en çok 1/16 px içeride kalır, karşılaştırma bunu da ölçer.
        const nokta = (i: number) => `${sayi((v[i] + 0.5) / olcek)} ${sayi((v[i + 1] + 0.5) / olcek)}`;
        let s = `M${nokta(0)}`;
        for (let i = 2; i < v.length; i += 2) s += `L${nokta(i)}`;
        parcalar.push(s + 'Z');
      } finally { kontur.delete(); yaklasik.delete(); }
    }
    return parcalar.join('');
  } finally {
    kaynak.delete(); buyuk.delete(); ikili.delete(); sekiz.delete(); konturlar.delete(); hiyerarsi.delete();
  }
}

const sayi = (x: number) => String(Math.round(x * 1000) / 1000);

export function vektorlestir(cv: OpenCv, g: Rgba, palet: Renk[]): VektorKatmani[] {
  return katmanHaritalari(g, palet)
    .map((h, k) => ({ renk: palet[k], d: haritayiIzle(cv, h, g.genislik, g.yukseklik) }))
    .filter((k) => k.d.length > 0);
}

const hex = (r: Renk) => '#' + r.map((c) => c.toString(16).padStart(2, '0')).join('');

/**
 * SVG metni. `olcek` yalnız width/height özniteliğini değiştirir (çizim aynı): kayıtlı vektör 8x
 * boyutla yazılır ki şablonun "kaynak küçük" denetimi (naturalWidth) onu raster gibi saymasın;
 * karşılaştırma için 1x yazılır.
 */
export function svgYaz(katmanlar: VektorKatmani[], W: number, H: number, olcek = VEKTOR_OLCEK): string {
  const yollar = katmanlar.map((k) => `<path fill="${hex(k.renk)}" fill-rule="evenodd" d="${k.d}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * olcek}" height="${H * olcek}">${yollar}</svg>`;
}

// ─── 3. Karşılaştırma ────────────────────────────────────────────────────────

/** Kabul: ortalama fark (0–255) bunun altında olmalı. */
export const KABUL_ORTALAMA = 1;
/** "Büyük fark" eşiği (herhangi bir kanalda, 0–255). */
export const BUYUK_FARK = 128;
/** Büyük fark eden piksellerin mürekkep alanına oranı en çok bu kadar ("yok denecek kadar az"). */
export const KABUL_BUYUK_ORAN = 0.0001;

export interface Karsilastirma {
  /** Mürekkep alanında (iki görüntüden birinde alfa > 0) kanal başına ortalama mutlak fark, 0–255. */
  ortalama: number;
  /** Herhangi bir kanalı 128'den fazla fark eden piksel sayısı. */
  buyukFark: number;
  murekkep: number;
  kabul: boolean;
}

/**
 * Ön çarpılmış RGBA farkı (saydam pikselin rengi anlamsız; yarı saydam kenar renkle birlikte ölçülür).
 * Ortalama tüm görüntüye değil mürekkep alanına bölünür: seyrek logoda boş zemin farkı sulandırmasın.
 */
export function karsilastir(a: Rgba, b: Rgba): Karsilastirma {
  if (a.genislik !== b.genislik || a.yukseklik !== b.yukseklik) throw new Error('Boyutlar farklı');
  let toplam = 0, buyukFark = 0, murekkep = 0;
  const x = a.veri, y = b.veri;
  for (let i = 0; i < x.length; i += 4) {
    const aa = x[i + 3], ab = y[i + 3];
    if (aa === 0 && ab === 0) continue;
    murekkep += 1;
    let enBuyuk = Math.abs(aa - ab);
    toplam += enBuyuk;
    for (let c = 0; c < 3; c++) {
      const f = Math.abs(x[i + c] * aa - y[i + c] * ab) / 255;
      toplam += f;
      if (f > enBuyuk) enBuyuk = f;
    }
    if (enBuyuk > BUYUK_FARK) buyukFark += 1;
  }
  const ortalama = murekkep ? toplam / (murekkep * 4) : 0;
  return { ortalama, buyukFark, murekkep, kabul: murekkep > 0 && ortalama < KABUL_ORTALAMA && buyukFark <= Math.floor(murekkep * KABUL_BUYUK_ORAN) };
}
