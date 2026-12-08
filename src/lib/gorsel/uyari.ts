/**
 * Görsel Stüdyosu uyarıları → ekibin anlayacağı kısa Türkçe cümleler.
 *
 * Şablon denetimi (`window.CHECK.uyarilar`), sunucunun 422 uyarıları, şema hataları ve
 * sunucu hata metni teknik yazılır. Panel ilk satırda yalnız `cumle`yi gösterir; ham metin
 * `ayrinti` olarak kapalı bir "Ayrıntı" altında durur. Saf fonksiyonlar; testi:
 * scripts/check-gorsel-sonuc.ts.
 *
 * Bu yalnız GÖSTERİMDİR: uyarının kendisi aynen kalır, varsa dosya yine teslim edilmez.
 */

export interface GorselUyari {
  cumle: string;
  ayrinti: string;
}

type Ceviri = [RegExp, (m: RegExpMatchArray) => string];

const CEVIRILER: Ceviri[] = [
  // Maç sonucu şablonu
  [/fotoğraf kaynağından büyük gösteriliyor \(en az (\d+)×(\d+)/, (m) => `Kapak fotoğrafı küçük, en az ${m[1]}×${m[2]} olmalı.`],
  [/^logo kaynağı küçük: ?(.*)$/, (m) => `${m[1].trim() || 'Bir'} logosu küçük; daha büyük bir logo dosyası gerekli.`],
  [/^logo zeminde seçilmiyor: (.+?) \((.+)\)$/, (m) => `${m[1]} logosu zeminde görünmüyor (${m[2]}). Zemine uygun bir logo yükle.`],
  [/^logo kontrastı düşük: (.+?) \((.+)\)$/, (m) => `${m[1]} logosunun zeminle renk farkı düşük (${m[2]}); gözle kontrol et.`],
  [/^logo tek renge çevrildi: (.+?) \((koyu|beyaz);/, (m) => `${m[1]} logosu zeminde seçilmediği için ${m[2]} tek renge çevrildi; ayrıntısı kaybolmuş mu, gözle bak.`],
  [/^(.+): logo açılamadı$/, (m) => `${m[1]} logosu açılamadı.`],
  [/^YouTube güvenli alanı dışında: (.+)$/, (m) => `${m[1]} YouTube kesimine (4:5) sığmıyor ya da kenara çok yakın; dosya üretilmedi.`],
  [/^font açılamadı: (.+)$/, (m) => `Yazı tipi açılamadı (${m[1]}); dosya üretilmedi. Sayfayı yenile, düzelmezse haber ver.`],
  [/^fontta olmayan karakter: (\S+)/, (m) => `“${m[1]}” harfi yazı tipinde yok (ör. Kiril); “Düzelt”ten adı Latin harfleriyle yaz.`],
  [/^dış kaynak yüklendi: (.+)$/, (m) => `Şablon dışarıdan dosya yükledi (${m[1]}); dosya üretilmedi.`],
  [/^istatistik seri toplamı değil/, () => "İstatistik yalnız bir haritanın; HLTV seri toplamını verince açılır."],
  [/^HLTV filigranı yarım görünüyor/, () => 'Kapakta HLTV filigranı yarım kalıyor. Fotoğrafa tıklayıp odağı kaydır: filigran tamamen içeride ya da tamamen dışarıda olsun.'],
  [/^(fotoğraf|görsel) açılamadı$/, () => 'Fotoğraf açılamadı; başka bir dosya dene.'],
  [/^görsel açılamadı: (.+)$/, (m) => `${m[1]} görseli açılamadı.`],
  [/harita kutuları taşıyor/, () => 'Harita kutuları sayfaya sığmıyor.'],
  [/tablo sayfaya sığmıyor/, () => 'İstatistik tablosu sayfaya sığmıyor.'],
  [/^sığmayan yazı: (.+)$/, (m) => `“${m[1]}” yazısı kutusuna sığmıyor.`],
  [/^sütun çizgisi kaymış: (.+)$/, (m) => `İstatistik tablosunda ${m[1]} satırının sütunları kaymış.`],
  [/^bayrak yok: (.+?)(\.svg)?$/, (m) => `Bir oyuncunun bayrağı bulunamadı (${m[1].toUpperCase()}).`],
  [/seri skoru oynanan harita sayısıyla tutmuyor/, () => 'Seri skoru oynanan harita sayısıyla tutmuyor.'],
  [/^(.+): 5 oyuncu olmalı$/, (m) => `${m[1]} kadrosunda 5 oyuncu yok.`],
  [/rating sırası bozuk/, () => 'Oyuncular rating sırasında değil.'],
  [/^hiza/, () => 'Hizalama tamamlanamadı; bir kez daha dene.'],
  [/şablon denetimi okunamadı/, () => 'Şablon çizilemedi; bir kez daha dene.'],
  // Maç günü şablonu
  [/görsel kaynağından büyük gösteriliyor \([\d.]+x\): (.+)$/, (m) => `“${m[1]}” görseli küçük; daha büyük bir dosya gerekli.`],
  [/rakip logosu şeffaf değil/, () => 'Rakip logosunun arka planı var; şeffaf PNG ya da SVG yükle.'],
  [/takım logosu şeffaf değil/, () => 'Takım logosunun arka planı var.'],
  [/^isim sığmıyor: (.+)$/, (m) => `“${m[1]}” adı sığmıyor.`],
  [/^isim kenara çok yakın/, () => 'Bir oyuncu adı kenara çok yakın.'],
  [/^kenara çok yakın/, () => 'Bir öğe sayfa kenarına çok yakın.'],
  [/^(logolar|başlar) .* çok yakın$/, () => 'Logolar başka bir öğeye çok yakın.'],
  [/turnuva satırı çok uzun/, () => 'Turnuva satırı çok uzun; kısalt.'],
  // Şema (alan yolu: mesaj)
  [/^foto: /, () => 'Kapak fotoğrafı kullanılamıyor; JPEG, PNG ya da WebP yükle.'],
  [/^takimlar\.0\.logo: /, () => 'Takım logosu kullanılamıyor.'],
  [/^takimlar\.1\.logo: /, () => 'Rakip logosu kullanılamıyor.'],
  [/^takimlar\.\d\.(oyuncular|ad)/, () => 'Oyuncu istatistikleri eksik ya da hatalı.'],
  [/^haritalar/, () => 'Harita bilgisi eksik.'],
  [/^(skor|turnuva|asama|turnuvaUzun)/, () => 'Skor ya da turnuva bilgisi eksik.'],
  // Sunucu
  [/^Gönderilecek veri çok büyük/, (m) => m.input ?? ''],
  [/HTTP 413/, () => 'Gönderilen veri sunucu sınırını aşıyor; daha küçük bir fotoğraf ya da logo kullan.'],
  [/^Sunucuya ulaşılamadı/, () => 'Sunucuya ulaşılamadı; bağlantını kontrol et.'],
  [/^Görsel üretilemedi/, () => 'Dosya üretilemedi; birazdan bir kez daha dene.'],
];

export function uyariCumlesi(ham: string): GorselUyari {
  const metin = ham.trim();
  for (const [desen, yaz] of CEVIRILER) {
    const m = metin.match(desen);
    if (m) return { cumle: yaz(m), ayrinti: metin };
  }
  return { cumle: 'Şablon bir sorun buldu.', ayrinti: metin };
}

/** Aynı cümleye düşen uyarılar tek satır olur; ayrıntılar birleşir. */
export function uyariCumleleri(hamlar: string[]): GorselUyari[] {
  const harita = new Map<string, string[]>();
  for (const h of hamlar) {
    const u = uyariCumlesi(h);
    harita.set(u.cumle, [...(harita.get(u.cumle) ?? []), u.ayrinti]);
  }
  return [...harita].map(([cumle, a]) => ({ cumle, ayrinti: [...new Set(a)].join('\n') }));
}

export type LogoSorunu = 'kucuk' | 'kontrast';

/**
 * Şablon uyarılarından sorunlu logoları bulur: 0 = takım, 1 = rakip. 'kucuk' = HD için kaynak küçük,
 * 'kontrast' = zeminde görünmüyor. Uyarıda ad yoksa (ör. tablo şeridi) ikisi de döner. Logo hiçbir
 * zaman sessizce büyütülmez ya da değiştirilmez; panel bu logoların "yükle" alanını öne çıkarır.
 */
export function sorunluLogolar(hamlar: string[], adlar: [string, string]): Partial<Record<0 | 1, LogoSorunu>> {
  const sonuc: Partial<Record<0 | 1, LogoSorunu>> = {};
  for (const h of hamlar) {
    const m = h.match(/^logo kaynağı küçük:\s*(.*)$/) ?? h.match(/^logo zeminde seçilmiyor:\s*(.+?) \(/);
    if (!m) continue;
    const sorun: LogoSorunu = h.startsWith('logo kaynağı') ? 'kucuk' : 'kontrast';
    const ad = m[1].trim().toLocaleUpperCase('en-US');
    const i = ([0, 1] as const).filter((k) => ad && adlar[k].toLocaleUpperCase('en-US').startsWith(ad.slice(0, 20)));
    for (const k of i.length ? i : ([0, 1] as const)) sonuc[k] ??= sorun;
  }
  return sonuc;
}

/** "12 dk önce", "3 saat önce", "2 gün önce". */
export function gecenSure(iso: string, simdi: number = Date.now()): string {
  const dk = Math.max(0, Math.round((simdi - new Date(iso).getTime()) / 60_000));
  if (dk < 60) return `${Math.max(1, dk)} dk önce`;
  const saat = Math.round(dk / 60);
  return saat < 24 ? `${saat} saat önce` : `${Math.round(saat / 24)} gün önce`;
}
