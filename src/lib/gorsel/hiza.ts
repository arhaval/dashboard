/**
 * Piksel hassasiyetinde hiza (Görsel Stüdyosu, 30 Kasım 2026).
 *
 * Tarayıcı yazının kutusunu bilir, harfin gerçek çizgisini (mürekkebini) bilmez: italik rakamlar
 * kutudan taşar, "1" ile "8"in mürekkebi farklı genişliktedir, harf aralığı sona boşluk ekler.
 * Bu yüzden şablon çizilir, ekran görüntüsünde her öğenin mürekkep sınırı ölçülür, kurala göre
 * düzeltme hesaplanır ve şablon düzeltmeyle yeniden çizilir; hata HIZA_TOLERANS altına inene dek.
 *
 * Şablon sözleşmesi: hizalanan öğede data-h="<anahtar>", kabında data-hc="<anahtar>"; şablon
 * CHECK.R'de her anahtarın CSS px dikdörtgenini, CHECK.IMG'de resim olanları verir.
 * Kurallar şablona özeldir (KURALLAR); yeni şablon kendi kural fonksiyonunu ekler.
 */

export const HIZA_TOLERANS = 0.25; // CSS px (2x çizimde yarım cihaz pikseli)
export const HIZA_AZAMI_TUR = 6;

export type Dikdortgen = [number, number, number, number]; // sol, üst, sağ, alt (CSS px)
export type HizaDuzeltmesi = Record<string, [number, number]>;

export interface Olcum {
  R: Record<string, Dikdortgen>;
  IMG: string[];
}

/** Ham RGBA ekran görüntüsü (cihaz pikseli). */
export interface Goruntu {
  veri: Uint8Array | Buffer;
  genislik: number;
  yukseklik: number;
  olcek: number;
}

const cx = (q: Dikdortgen) => (q[0] + q[2]) / 2;
const cy = (q: Dikdortgen) => (q[1] + q[3]) / 2;

class Olcer {
  private readonly img: Set<string>;
  constructor(private readonly g: Goruntu, readonly R: Record<string, Dikdortgen>, img: string[]) {
    this.img = new Set(img);
  }

  rect(k: string): Dikdortgen {
    const r = this.R[k];
    if (!r) throw new Error(`hiza: öğe yok (${k})`);
    return r;
  }

  var(k: string): boolean { return k in this.R; }

  /**
   * Hedefi cihaz pikseline oturtur (hata ≤ 0,5 / ölçek ≤ 0,25 px). İtalik yazı açık zeminde yarım pikselden
   * kaydıkça mürekkep genişliği değişip hiza turları salınabiliyor; düzeltmeler ızgaraya düşünce kayma
   * fazı sabit kalır ve ölçüm her turda aynı çıkar.
   */
  izgara(x: number): number { return Math.round(x * this.g.olcek) / this.g.olcek; }

  /** Bölge içindeki piksellerin zeminden (bölge çerçevesinin medyanı) %50'den fazla ayrılanlarının sınırı. */
  private bolge(l: number, t: number, r: number, b: number) {
    const { veri, genislik, olcek } = this.g;
    const L = Math.round(l * olcek), T = Math.round(t * olcek), Rr = Math.round(r * olcek), B = Math.round(b * olcek);
    const w = Rr - L, h = B - T;
    if (w < 3 || h < 3) throw new Error('hiza: ölçüm bölgesi çok küçük');
    const px = (x: number, y: number) => { const i = ((T + y) * genislik + (L + x)) * 4; return [veri[i], veri[i + 1], veri[i + 2], veri[i + 3]]; };
    const halka: number[][] = [];
    for (let x = 0; x < w; x++) { halka.push(px(x, 0), px(x, h - 1)); }
    for (let y = 0; y < h; y++) { halka.push(px(0, y), px(w - 1, y)); }
    const medyan = [0, 1, 2, 3].map((c) => { const d = halka.map((p) => p[c]).sort((a, b2) => a - b2); return d[d.length >> 1]; });
    const fark = new Float32Array(w * h);
    let enCok = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = px(x, y);
      const f = Math.abs(p[0] - medyan[0]) + Math.abs(p[1] - medyan[1]) + Math.abs(p[2] - medyan[2]) + Math.abs(p[3] - medyan[3]);
      fark[y * w + x] = f; if (f > enCok) enCok = f;
    }
    const esik = Math.max(40, 0.5 * enCok);
    return { L, T, w, h, dolu: (x: number, y: number) => fark[y * w + x] > esik };
  }

  /** Öğenin mürekkep sınırı. Resimlerde dikdörtgenin kendisi (logolar kırpılmış). */
  ink(k: string, kap?: string, ex = 8, ey = 3): Dikdortgen {
    if (this.img.has(k)) return this.rect(k);
    let [l, t, r, b] = this.rect(k);
    l -= ex; t -= ey; r += ex; b += ey;
    if (kap) { const c = this.rect(kap); l = Math.max(l, c[0] + 2); t = Math.max(t, c[1] + 2); r = Math.min(r, c[2] - 2); b = Math.min(b, c[3] - 2); }
    const bl = this.bolge(l, t, r, b);
    let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
    for (let y = 0; y < bl.h; y++) for (let x = 0; x < bl.w; x++) if (bl.dolu(x, y)) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (x1 < 0) throw new Error(`hiza: mürekkep bulunamadı (${k})`);
    const s = this.g.olcek;
    return [(bl.L + x0) / s, (bl.T + y0) / s, (bl.L + x1 + 1) / s, (bl.T + y1 + 1) / s];
  }

  /** "30-17" hücresi: mürekkep sütun öbeklerine ayrılır; en alçak öbek tire, solu K, sağı D. */
  kdInk(kap: string): [Dikdortgen, Dikdortgen, Dikdortgen] {
    const [l, t, r, b] = this.rect(kap);
    const bl = this.bolge(l + 2, t + 2, r - 2, b - 2);
    const obekler: { x0: number; x1: number; y0: number; y1: number }[] = [];
    let x = 0;
    while (x < bl.w) {
      const sutunDolu = (xx: number) => { for (let y = 0; y < bl.h; y++) if (bl.dolu(xx, y)) return true; return false; };
      if (!sutunDolu(x)) { x++; continue; }
      const x0 = x; let y0 = Infinity, y1 = -1;
      while (x < bl.w && sutunDolu(x)) { for (let y = 0; y < bl.h; y++) if (bl.dolu(x, y)) { if (y < y0) y0 = y; if (y > y1) y1 = y; } x++; }
      obekler.push({ x0, x1: x, y0, y1: y1 + 1 });
    }
    if (obekler.length < 3) throw new Error(`hiza: K-D ayrıştırılamadı (${kap})`);
    let di = 0;
    obekler.forEach((o, i) => { if (o.y1 - o.y0 < obekler[di].y1 - obekler[di].y0) di = i; });
    const s = this.g.olcek;
    const birles = (os: typeof obekler): Dikdortgen => [
      (bl.L + Math.min(...os.map((o) => o.x0))) / s, (bl.T + Math.min(...os.map((o) => o.y0))) / s,
      (bl.L + Math.max(...os.map((o) => o.x1))) / s, (bl.T + Math.max(...os.map((o) => o.y1))) / s,
    ];
    return [birles(obekler.slice(0, di)), birles([obekler[di]]), birles(obekler.slice(di + 1))];
  }
}

/** TitanSeat kutusu altta, yatay ortada (iki sayfa da haber ailesi; üstte logo yok, A şeritteki sekmede). */
function titanSeatKutusu(m: Olcer, d: HizaDuzeltmesi) {
  d.T = [540 - cx(m.rect('T')), 0];
}

function macSonucuSonuc(m: Olcer): HizaDuzeltmesi {
  const d: HizaDuzeltmesi = {};
  titanSeatKutusu(m, d);
  // Logo kutuları: logo ve ad kutunun yatay ortasında; logo+ad grubu iki kutuda aynı, tam piksel yükseklikte.
  const nA = m.ink('nA', 'tileA', 12), tA = m.rect('tileA');
  const hedefUst = Math.round(cy(tA) - (nA[3] - m.rect('lkA')[1]) / 2);
  for (const X of ['A', 'B']) {
    const tile = m.rect('tile' + X), lg = m.rect('l' + X), n = m.ink('n' + X, 'tile' + X, 12);
    d['l' + X] = [cx(tile) - cx(lg), 0];
    d['n' + X] = [cx(tile) - cx(n), 0];
    const dy = hedefUst - m.rect('lk' + X)[1];
    d['lk' + X] = [0, dy]; d['nb' + X] = [0, dy];
  }
  // Seri skoru: tire iki rakama eşit uzaklıkta, grup kutunun tam ortasında.
  const sk = m.rect('skor'), s0 = m.ink('s0', 'skor', 14), sd = m.ink('sd', 'skor', 4), s1 = m.ink('s1', 'skor', 14);
  const ARA = 32, w0 = s0[2] - s0[0], wd = sd[2] - sd[0], w1 = s1[2] - s1[0];
  const sol = cx(sk) - (w0 + ARA + wd + ARA + w1) / 2;
  d.s0 = [sol - s0[0], cy(sk) - cy(s0)];
  d.sd = [sol + w0 + ARA - sd[0], cy(sk) - cy(sd)];
  d.s1 = [sol + w0 + ARA + wd + ARA - s1[0], cy(sk) - cy(s1)];
  // Turnuva şeridi: yazılar iki kenardan 26 px içeride, dikey ortada.
  const se = m.rect('serit'), sL = m.ink('sL', 'serit'), sR = m.ink('sR', 'serit');
  // Soldaki A sekmesinden (78 + 22 px) sonra.
  d.sL = [se[0] + 100 - sL[0], cy(se) - cy(sL)];
  d.sR = [se[2] - 26 - sR[2], cy(se) - cy(sR)];
  // Harita kutuları: skor ve ad yatay ortada; grup üst çizginin altında kalan alanda dikey ortada.
  for (let i = 0; m.var(`mb${i}`); i++) {
    const mb = m.rect(`mb${i}`), sc = m.ink(`m${i}`, `mb${i}`, 10), lb = m.ink(`ml${i}`, `mb${i}`, 6);
    const dy = (mb[1] + 4 + mb[3]) / 2 - (sc[1] + lb[3]) / 2;
    d[`m${i}`] = [cx(mb) - cx(sc), dy];
    d[`ml${i}`] = [cx(mb) - cx(lb), dy];
  }
  return d;
}

function macSonucuTablo(m: Olcer): HizaDuzeltmesi {
  const d: HizaDuzeltmesi = {};
  titanSeatKutusu(m, d);
  // Başlık kutusu: [A logosu] [skor A : B] [B logosu] bloğu kutunun tam ortasında; skor ve iki logonun
  // dikey ortası kutunun ortasında (logolar mürekkebiyle, saydam kenar sayılmaz).
  const basb = m.rect('basb'), by = cy(basb);
  const l0 = m.ink('bl0', 'basb', 4), l1 = m.ink('bl1', 'basb', 4);
  const s0 = m.ink('bs0', 'basb', 6), sd = m.ink('bsd', 'basb', 4), s1 = m.ink('bs1', 'basb', 6);
  const LOGO_ARA = 28, SKOR_ARA = 18;   // CSS ile aynı (#bas gap, .bs gap)
  const w = (r: number[]) => r[2] - r[0];
  const sky = (Math.min(s0[1], s1[1]) + Math.max(s0[3], s1[3])) / 2;
  const toplam = w(l0) + LOGO_ARA + w(s0) + SKOR_ARA + w(sd) + SKOR_ARA + w(s1) + LOGO_ARA + w(l1);
  let x = cx(basb) - toplam / 2;
  const z = (v: number) => m.izgara(v);
  d.bl0 = [z(x) - l0[0], z(by - cy(l0))]; x += w(l0) + LOGO_ARA;
  d.bs0 = [z(x) - s0[0], z(by - sky)]; x += w(s0) + SKOR_ARA;
  d.bsd = [z(x) - sd[0], z(by - cy(sd))]; x += w(sd) + SKOR_ARA;
  d.bs1 = [z(x) - s1[0], z(by - sky)]; x += w(s1) + LOGO_ARA;
  d.bl1 = [z(x) - l1[0], z(by - cy(l1))];

  const satirlar = (j: number) => { const s: (string | number)[] = ['h']; for (let r = 0; m.var(`row${j}_${r}`); r++) s.push(r); return s; };
  // Sayı sütunları: değerler ortak sağ çizgide (ondalık hizası), değer bloğu sütunun ortasında; iki tabloda aynı çizgi.
  const blokSag: Record<number, number> = {};
  for (const n of [2, 3, 4, 5]) {
    let W = 0;
    for (const j of [0, 1]) for (const r of satirlar(j).slice(1)) { const i = m.ink(`c${j}_${r}_${n}`, `cc${j}_${r}_${n}`, 4); W = Math.max(W, i[2] - i[0]); }
    blokSag[n] = cx(m.rect(`cc0_0_${n}`)) + W / 2;
  }
  const KD_ARA = 5;
  for (const j of [0, 1]) {
    const tb = m.rect(`tb${j}`), c = cy(tb);
    const tl = m.rect(`tl${j}`), ls = m.rect(`tls${j}`);
    d[`tl${j}`] = [cx(ls) - cx(tl), c - cy(tl)];                       // logo yuvanın ortasında
    const tn = m.ink(`tn${j}`, `tb${j}`, 12);
    d[`tn${j}`] = [ls[2] + 18 - tn[0], c - cy(tn)];                      // iki takım adı aynı x'ten
    for (const r of satirlar(j)) {
      const q = `${j}_${r}`, row = m.rect(`row${q}`), rc = cy(row);
      const dyr = rc - cy(m.ink(`c${q}_2`, `cc${q}_2`, 4));             // satırın dikey düzeltmesi rakamlardan (büyük harf yüksekliği)
      for (const n of [2, 3, 4, 5]) {
        const k = `c${q}_${n}`, ink = m.ink(k, `cc${q}_${n}`, 4);
        d[k] = [r === 'h' ? cx(m.rect(`cc${q}_${n}`)) - cx(ink) : blokSag[n] - ink[2], dyr];
      }
      if (r === 'h') {
        const nk = m.ink(`c${q}_0`, `cc${q}_0`, 4);
        d[`c${q}_0`] = [row[0] + 24 - nk[0], dyr];
      } else {
        const f = m.rect(`f${q}`), dxf = row[0] + 24 - f[0];
        d[`f${q}`] = [dxf, rc - cy(f)];
        d[`c${q}_0`] = [f[2] + dxf + 14 - m.rect(`c${q}_0`)[0], dyr];   // nick harf başından (j kancası içeri itmesin)
      }
      const [K, T, D] = m.kdInk(`cc${q}_1`), xk = cx(m.rect(`cc${q}_1`)), dxd = xk - cx(T);
      d[`kd${q}`] = [dxd, dyr];
      d[`k${q}`] = [T[0] + dxd - KD_ARA - K[2], dyr];
      d[`kD${q}`] = [T[2] + dxd + KD_ARA - D[0], dyr];
    }
  }
  return d;
}

export const HIZA_KURALLARI: Record<string, (m: Olcer) => HizaDuzeltmesi> = {
  'mac-sonucu/sonuc': macSonucuSonuc,
  'mac-sonucu/tablo': macSonucuTablo,
};

/** Bir ölçüm turu: kalan hatalar. Sıfıra yakınsa (≤ tolerans) hizalama bitmiştir. */
export function hizaHatasi(kural: string, g: Goruntu, o: Olcum): { duzeltme: HizaDuzeltmesi; enBuyuk: number } {
  const f = HIZA_KURALLARI[kural];
  if (!f) throw new Error(`hiza: kural yok (${kural})`);
  const duzeltme = f(new Olcer(g, o.R, o.IMG));
  const enBuyuk = Math.max(0, ...Object.values(duzeltme).map(([a, b]) => Math.max(Math.abs(a), Math.abs(b))));
  return { duzeltme, enBuyuk };
}

/** Önceki düzeltmelere bu turun hatasını ekler. */
export function hizaBirlestir(onceki: HizaDuzeltmesi, hata: HizaDuzeltmesi): HizaDuzeltmesi {
  const s: HizaDuzeltmesi = { ...onceki };
  for (const [k, [dx, dy]] of Object.entries(hata)) {
    const o = s[k] ?? [0, 0];
    s[k] = [+(o[0] + dx).toFixed(3), +(o[1] + dy).toFixed(3)];
  }
  return s;
}
