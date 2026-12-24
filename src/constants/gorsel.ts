/**
 * Görsel Stüdyosu sabitleri.
 *
 * Şablonlar ve varlıkları (font, zemin, logo, oyuncu fotoğrafı) repodaki
 * `gorsel/` klasöründe durur; bu klasör sunucuya özeldir, `public/` altında
 * değildir. Panelde yalnızca yetkili kullanıcıya /api/gorsel/varlik üzerinden
 * açılır. Kurallar ve yeni şablon ekleme: gorsel/BENIOKU.md.
 */

/** Varlık köküne göre yol: "takimlar/bbl/logo.png" gibi. */
export type GorselVarlikYolu = string;

export type GorselSablon = 'mac-gunu' | 'mac-sonucu' | 'kapanis' | 'haber' | 'karne';
export type GorselCikti = 'post' | 'post-hd' | 'hikaye';
export type GorselFormat = 'post' | 'hikaye';

export interface GorselCiktiTanimi {
  etiket: string;
  format: GorselFormat;
  /** Teslim edilen dosyanın boyutu. */
  genislik: number;
  yukseklik: number;
  /** Petrol mesh zemini, teslim boyutunda. */
  zemin: GorselVarlikYolu;
}

/**
 * Sayfa 1080 px genişlikte, 2x ölçekte (2160 px) çizilir. 1080'lik çıktılar bu
 * çizimden mitchell ile, keskinleştirmesiz küçültülür; HD çıktı çizimin kendisidir (fotoğraflar HD
 * için birebir üretildiğinden yeniden örnekleme olmaz). 4x çizim sunucu
 * fonksiyonunun belleğini (1 GB) aşıyordu.
 */
export const GORSEL_SAYFA_GENISLIGI = 1080;
export const GORSEL_CIZIM_OLCEGI = 2;

export const GORSEL_CIKTILAR: Record<GorselCikti, GorselCiktiTanimi> = {
  post:      { etiket: 'Post 1080×1440',    format: 'post',   genislik: 1080, yukseklik: 1440, zemin: 'ortak/zemin/post.png' },
  'post-hd': { etiket: 'Post HD 2160×2880', format: 'post',   genislik: 2160, yukseklik: 2880, zemin: 'ortak/zemin/post-hd.png' },
  hikaye:    { etiket: 'Hikâye 1080×1920',  format: 'hikaye', genislik: 1080, yukseklik: 1920, zemin: 'ortak/zemin/hikaye.png' },
};

export const GORSEL_FORMAT_YUKSEKLIK: Record<GorselFormat, number> = { post: 1440, hikaye: 1920 };

export interface GorselSablonTanimi {
  ad: string;
  dosya: GorselVarlikYolu;
  ciktilar: GorselCikti[];
  /** Çıktının varsayılan zemini yerine bu şablonun zemini (ör. maç sonucu kum zemin). */
  zemin?: Partial<Record<GorselCikti, GorselVarlikYolu>>;
  /** Sunucu her öğenin mürekkebini ölçüp hizalar (lib/gorsel/hiza). Çizim 2-3 tur sürer. */
  hiza?: boolean;
  /** Son işlem: küçültmeden sonra tek renkli gren (±değer, 0–255 ölçeğinde). Deterministik (sabit tohum). */
  gren?: number;
  /**
   * Her indirmede ikinci dosya: YouTube gönderisi (4:5), aynı çizimin y=45–1395 kesimi (lib/gorsel/youtube).
   * Dosyalar "<ad>-instagram-WxH.png" ve "<ad>-youtube-WxH.png" adıyla tek zip'te döner.
   */
  youtube?: boolean;
}

export const GORSEL_SABLONLAR: Record<GorselSablon, GorselSablonTanimi> = {
  'mac-gunu': { ad: 'Maç Günü', dosya: 'sablonlar/mac-gunu.html', ciktilar: ['post', 'post-hd', 'hikaye'] },
  // İki sayfalı carousel: veri.sayfa 'sonuc' | 'tablo'. Kum zemin + A deseni, petrol ve beyaz bloklar (30 Kas 2026).
  'mac-sonucu': {
    ad: 'Maç Sonucu + İstatistik',
    dosya: 'sablonlar/mac-sonucu.html',
    ciktilar: ['post-hd', 'post'],
    zemin: { post: 'ortak/zemin/kum-post.png', 'post-hd': 'ortak/zemin/kum-post-hd.png' },
    hiza: true,
    youtube: true,
  },
  // Carousel'ların son sayfası: sabit marka sayfası, veri yok (yalnız olcek). Petrol zemin (varsayılan).
  // Tek görsellik postlarda kullanılmaz. Platformlar: YouTube, Kick, X, Instagram (1 Ara 2026).
  kapanis: { ad: 'Kapanış', dosya: 'sablonlar/kapanis.html', ciktilar: ['post-hd', 'post'] },
  // Haber postu (kilitli şablon, 8 Ara 2026): karbon zemin + kontur dokusu, fotoğraf, petrol başlık şeridi.
  // Teslim 1080×1440: 2x çizim → 1080 küçültme → gren. Zemin şablonun kendisinde (opak çizer).
  haber: { ad: 'Haber', dosya: 'sablonlar/haber.html', ciktilar: ['post'], gren: 5, youtube: true },
  // X Masası "Özel içerik": oyuncu / takım / sıralama karnesi (25 Ara 2026). Haber postunun dili; tek PNG.
  karne: { ad: 'Karne', dosya: 'sablonlar/karne.html', ciktilar: ['post'], gren: 5 },
};

/** Haber postundaki fotoğraf alanı (px, 1080 sayfada). Şablondaki FOTO_W/FOTO_H ile aynı. */
export const GORSEL_HABER_FOTO_ALANI = { genislik: 1080, yukseklik: 1120 } as const;
/** Haber metin sınırları (şablon ayrıca ölçer: başlık tek satır, açıklama en çok 2 satır). */
export const GORSEL_HABER_SINIR = { baslik: 48, aciklama: 120 } as const;

/** Maç sonucu 1. sayfadaki fotoğraf alanı (px, 1080 sayfada). Şablondaki FOTO_W/FOTO_H ile aynı. */
export const GORSEL_KAPAK_ALANI = { genislik: 1080, yukseklik: 858 } as const;
/** Maç sonucu carousel'ı HD iner (Instagram kendi küçültür); her sayfa bu çıktıyla çizilir. */
export const GORSEL_MAC_SONUCU_CIKTI: GorselCikti = 'post-hd';
/** HD'de fotoğraf büyütülmeden alanı doldurmak için gereken en küçük boy (alan × 2). */
export const GORSEL_KAPAK_EN_AZ = { genislik: GORSEL_KAPAK_ALANI.genislik * 2, yukseklik: GORSEL_KAPAK_ALANI.yukseklik * 2 } as const;

/** arhaval.com'un biten maç listesi: son kaç saat (uç: tahmin reposu, api/gorsel/biten-maclar). */
export const GORSEL_BITEN_MAC_SAAT = 48;

export interface GorselOyuncu {
  nick: string;
  /**
   * HLTV kadrajıyla birebir aynı kadraj, şeffaf PNG (havuzdan üretilir). 1120×1168 HD çıktıya da
   * yeter; 800×834 yalnız 1080'lik çıktılara yeter (şablon büyütmeyi reddeder).
   */
  foto: GorselVarlikYolu;
}

export interface GorselTakim {
  ad: string;
  /** arhaval.com'daki takım adı/slug eşleşmeleri (küçük harf, yalnız harf-rakam). */
  eslesme?: string[];
  /** Beyaz tek renk ya da şeffaf logo; şablon beyaza çevirir ve ölçer. */
  logo: GorselVarlikYolu;
  /** Takımın kendi renkli logosu (maç sonucu carousel'ı beyaz kutularda renkli logo kullanır). */
  logoRenk?: GorselVarlikYolu;
  /** Oyuncuları şablonda soldan sağa bu sırayla; ortadaki (3.) en önde durur. */
  oyuncular?: GorselOyuncu[];
  /** Fotoğraflar HD çıktı için yeterli değilse false (ör. yalnız 800 px HLTV fotoğrafı varsa). */
  hdFoto?: boolean;
}

/**
 * Kadrosu ve fotoğrafları hazır olan takımlar. Yeni takım: fotoğraflar havuza
 * girer, 1,4 kat kadrajları `gorsel/takimlar/<takim>/oyuncular/` altına konur,
 * buraya eklenir.
 */
export const GORSEL_TAKIMLAR: Record<string, GorselTakim> = {
  bbl: {
    ad: 'BBL Esports',
    eslesme: ['bblesports', 'bbl'],
    logo: 'takimlar/bbl/logo.png',
    // Beyaz siluet (2400×1920), arhaval.com Team.primaryColor #c09010 ile boyandı (2 Ara 2026,
    // scripts/gorsel-logo-renk.ts).
    logoRenk: 'takimlar/bbl/logo-renk.png',
    oyuncular: [
      { nick: 'leakz',   foto: 'takimlar/bbl/oyuncular/leakz.png' },
      { nick: 'salazar', foto: 'takimlar/bbl/oyuncular/salazar.png' },
      { nick: 'NickyB',  foto: 'takimlar/bbl/oyuncular/nickyb.png' },
      { nick: 'IceBerg', foto: 'takimlar/bbl/oyuncular/iceberg.png' },
      { nick: 'MistR',   foto: 'takimlar/bbl/oyuncular/mistr.png' },
    ],
  },
  // Kadro PGL Major Singapore 2026 listesiyle doğrulandı (Kasım 2026). Fotoğraflar HLTV'nin
  // 2026 fotoğrafları (2x); çekim fotoğrafı gelince değiştirilir.
  ef: {
    ad: 'Eternal Fire',
    eslesme: ['eternalfire', 'ef'],
    logo: 'takimlar/ef/logo.png',
    // Beyaz siluet, EF'in resmi logosundan örneklenen altın tonlarıyla boyandı (30 Kas 2026).
    logoRenk: 'takimlar/ef/logo-renk.png',
    hdFoto: false,
    oyuncular: [
      { nick: 'Kvem',    foto: 'takimlar/ef/oyuncular/kvem.png' },
      { nick: 'soulfly', foto: 'takimlar/ef/oyuncular/soulfly.png' },
      { nick: 'jottAAA', foto: 'takimlar/ef/oyuncular/jottaaa.png' },
      { nick: 'regali',  foto: 'takimlar/ef/oyuncular/regali.png' },
      { nick: 'MisteM',  foto: 'takimlar/ef/oyuncular/mistem.png' },
    ],
  },
  // Kadro PGL Major Singapore 2026 listesiyle doğrulandı (Kasım 2026). Fotoğraflar 16.07.2026 çekimi.
  aurora: {
    ad: 'Aurora',
    eslesme: ['aurora', 'auroragaming'],
    logo: 'takimlar/aurora/logo.png',
    // Turkuaz #0FC6BB, HLTV logosundan örneklendi (kullanıcı, 2 Ara 2026).
    logoRenk: 'takimlar/aurora/logo-renk.png',
    oyuncular: [
      { nick: 'woxic',    foto: 'takimlar/aurora/oyuncular/woxic.png' },
      { nick: 'Wicadia',  foto: 'takimlar/aurora/oyuncular/wicadia.png' },
      { nick: 'XANTARES', foto: 'takimlar/aurora/oyuncular/xantares.png' },
      { nick: 'Jimpphat', foto: 'takimlar/aurora/oyuncular/jimpphat.png' },
      { nick: 'kyxsan',   foto: 'takimlar/aurora/oyuncular/kyxsan.png' },
    ],
  },
  // Yalnız logo, kadro fotoğrafı yok: maç sonucu carousel'ında kullanılır, maç günü postu çıkmaz
  // (maç listesi "kadro fotoğrafları yok" engeli verir, formun takım listesinde görünmez).
  // Beyaz siluet 420×792 ve gece petrolü (#05262D) renkli sürüm: kullanıcının dosyaları (2 Ara 2026).
  // arhaval.com'daki primaryColor (#808080) varsayılan değer, FUT'un rengi değil. Koyu şeritte renkli
  // sürüm seçilmez, beyaz kullanılır (kontrast kuralı, şablon).
  fut: {
    ad: 'FUT',
    eslesme: ['fut', 'futesports'],
    logo: 'takimlar/fut/logo.png',
    logoRenk: 'takimlar/fut/logo-renk.png',
  },
};

/** Logosu hazır rakipler. Listede olmayan rakibin logosu formdan yüklenir. */
export const GORSEL_RAKIPLER: Record<string, GorselTakim> = {
  sinners: { ad: 'SINNERS', eslesme: ['sinners', 'sinnersesports'], logo: 'takimlar/sinners/logo.png' },
};

/**
 * arhaval.com'un yaklaşan maç listesi (HLTV verisi, Türk takımları). Panel bu listeden
 * maç seçtirir; seçilen maçın postu kendiliğinden doldurulur. Uç: tahmin reposu,
 * src/app/api/gorsel/yaklasan-maclar.
 *
 * Liste ekibin TARAYICISINDAN okunur: arhaval.com'un Vercel Firewall'u (bot koruması)
 * panelin sunucusundan gelen isteği 429 ile kesiyor, tarayıcı isteği geçiyor.
 */
export const GORSEL_ARHAVAL_COM_URL = process.env.NEXT_PUBLIC_ARHAVAL_COM_URL ?? 'https://arhaval.com';
/** Rakip logosu yalnız bu kaynaklardan indirilir (arhaval.com'un logo aynası Supabase depolamasında). */
export const GORSEL_LOGO_KAYNAKLARI: RegExp[] = [/\.supabase\.co$/i, /(^|\.)arhaval\.com$/i];
export const GORSEL_MAC_PENCERESI_SAAT = 72;
/** Maçın yayıncı listesinde bu geçiyorsa maçı Arhaval yayınlıyor sayılır (yayın satırı kuralı). */
export const GORSEL_ARHAVAL_KANALI = /arhaval/i;

/**
 * Arhaval'ın turnuva yazımı. HLTV adı desene uyarsa postta bu yazılır; "Stage 1" gibi
 * aşama ekleri korunur. Kural: Singapur Major noktasız I ile "SINGAPUR MAJOR".
 */
export const GORSEL_TURNUVA_ADLARI: { desen: RegExp; ad: string }[] = [
  { desen: /^(?=.*\bmajor\b)(?=.*\bsingapore\b).*$/i, ad: 'SINGAPUR MAJOR' },
];

/** Yüklenen logo için üst sınır (data URL uzunluğu, ~2 MB dosya). */
export const GORSEL_LOGO_AZAMI_URL = 2_800_000;
/** İndirilen logo dosyası için üst sınır (bayt). */
export const GORSEL_LOGO_AZAMI_BAYT = 2 * 1024 * 1024;

/** postMessage tipleri: panel ↔ şablon iframe'i. */
export const GORSEL_MESAJ = {
  hazir: 'gorsel-hazir',
  veri: 'gorsel-veri',
  denetim: 'gorsel-denetim',
} as const;
