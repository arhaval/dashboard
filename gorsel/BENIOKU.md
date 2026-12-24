# Görsel Stüdyosu varlıkları

Arhaval sosyal medya şablonları ve bunların kullandığı her şey bu klasörde durur. Panelde **Görsel Stüdyosu** (`/gorsel-studyosu`) bu klasörü kullanır.

Klasör `public/` altında değildir, yani dışarıya açık değildir. Panel önizlemesi dosyaları `/api/gorsel/varlik/...` üzerinden alır, sunucu çizimi ise doğrudan diskten okur. İki yol da yalnızca Görsel Stüdyosu yetkisi (`visual-studio`) olan kullanıcıya açıktır.

```
gorsel/
  sablonlar/mac-gunu.html     ← şablon (önizleme ve sunucu çizimi aynı dosyayı kullanır)
  ortak/fontlar/               ← Archivo (OFL) + Arhaval Sans kalın italik (yalnız büyük rakamlar)
  ortak/zemin/                 ← petrol mesh zemin: post (1080×1440), post-hd (2160×2880), hikaye (1080×1920)
  ortak/logolar/               ← Arhaval A, TitanSeat, YouTube, Kick
  takimlar/<takim>/logo.png    ← beyaz tek renk logo (yüksek çözünürlük)
  takimlar/<takim>/oyuncular/  ← oyuncu fotoğrafları, 1120×1168 şeffaf PNG
```

## Nasıl çalışır

0. **Maç seçimi:** Sayfanın üstünde arhaval.com'dan gelen yaklaşan Türk takımı maçları listelenir (önümüzdeki 72 saat; uç: `tahmin` reposu, `src/app/api/gorsel/yaklasan-maclar`). Liste ve rakip logosu ekibin tarayıcısından okunur: arhaval.com'un Vercel Firewall'u (bot koruması) panelin sunucusundan gelen isteği 429 ile kesiyor. Uç bu yüzden CORS'a açık; dosyayı yine sunucu çizer ve bütün veriyi yeniden doğrular. Her maç paylaşılmaz, paylaşılacak maçı ekip seçer. "Postu hazırla" formu doldurur: takım, rakip ve logosu, Türkiye saati, turnuva satırı, yayın satırı. Kişi önizlemede bakar ve indirir. Form elle de doldurulabilir.
   - **Engel (post hazırlanmaz):** takımın kadro fotoğrafları sistemde yok.
   - **Kontrol notu (post hazırlanır, kişi bakar):** HLTV kadrosu ile bizdeki fotoğraflar uyuşmuyor (yedek ya da ayrılan oyuncu), saat kesin değil, aşama Türkçeye çevrilemedi, rakip logosu yok ya da renkliydi, maçın yayıncılarında Arhaval yok.
   - Turnuva adı İngilizce büyük harfle (noktasız I) yazılır. Arhaval'ın kendi yazımı olan turnuvalar `GORSEL_TURNUVA_ADLARI` listesindedir (ör. SINGAPUR MAJOR). Aşama Türkçe büyük harfle yazılır; Swiss, Play-in gibi İngilizce terimler noktasız kalır.
1. **Önizleme:** Form doldurulur. Panel şablonu iframe'de açar (`?onizleme=1`), veriyi `postMessage` ile gönderir. Şablon çizer ve kendi denetim uyarılarını geri yollar.
2. **İndirme:** `/api/gorsel/render` aynı şablonu başsız Chromium'da 2 kat ölçekte (2160 px) çizer, sonra `src/lib/gorsel/birlestir.ts` ile zeminin üstüne birleştirir. 1080'lik çıktılar mitchell ile küçültülür, keskinleştirme yapılmaz (30 Kas 2026: keskinleştirme yazı ve logo kenarlarında açık renkli hale bırakıyor, yakınlaştırınca görünüyordu). Maç sonucu carousel'ı varsayılan olarak HD iner; Instagram kendi küçültür. HD çıktı çizimin kendisidir. Sonuç sRGB PNG olarak yazılır. Chromium GPU taklidi olmadan çalışır; bu hâliyle bellek kullanımı 1 GB'lık sunucu sınırının altında kalır.
3. **Denetim:** Şablonun uyarı listesi boş değilse dosya teslim edilmez. Kontrol edilenler: kenar boşluğu, logo/saat/etiket çakışması, isim sığması, görselin kaynağından büyük gösterilmesi (HD'de bile).

Vercel'de `@sparticuz/chromium` kullanılır. Yerelde Linux'ta da aynı paket çalışır. Windows ve macOS'ta önce `pnpm exec playwright install chromium` çalıştırılır ya da `PLAYWRIGHT_CHROMIUM_PATH` ayarlanır.

Oturum açmadan, komut satırından çizim (Claude Code da bunu kullanır, bkz. `.claude/skills/gorsel-studyosu/SKILL.md`):

```bash
pnpm gorsel --liste
pnpm gorsel mac-gunu --takim bbl --rakip sinners --turnuva "RUSH BRNO 2026 · YARI FİNAL" --saat 19.00 --cikti post,hikaye
pnpm gorsel mac-gunu --rakip-ad "TAKIM" --rakip-logo logo.svg --turnuva "..." --saat 21.30 --yayin yok --cikti post-hd
```

## Maç günü kuralları (onaylı, Kasım 2026)

- **Sahne düzeni, kart yok.** Zemin başların altından itibaren gece petrolüne (`#031C24` → `#021014`) koyulaşır. Oyuncuların gövdesi bu karanlığa erir.
- **Kadro:** Oyuncular omuz omuza durur. Ortadaki en önde, kenara doğru her kademe %5 daha karanlık. Oyuncu boyu HLTV kadrajının 1,4 katıdır.
- **Turnuva satırı** kutusuz yazılır, iki yanında ince çizgi vardır. Şablon yazıldığı gibi basar. Maç listesinden gelen satırda büyük harf kuralı kendiliğinden uygulanır (SINGAPUR MAJOR, YARI FİNAL); elle yazılırsa aynı kural elle uygulanır.
- **Maç bloğu:** Turnuva satırı, logolar ve saat tek grup hâlinde üst başlıkla başların tam ortasında durur. Saat Arhaval Sans kalın italik yazılır.
- **Logolar** beyaz tek renktir ve görsel olarak eşittir. Şablon her logoyu beyaza çevirir, boş kenarlarını kırpar ve kapsamasını ölçer. İki logo önce eşit alana getirilir, sonra daha dolu olanı `(seyrek kapsama / dolu kapsama)^0.35` oranında küçültülür. Çok geniş (EF) ya da çok uzun bir logo saate, turnuva satırına ya da kenara değecekse iki logo birlikte aynı oranda küçülür; eşitlik bozulmaz.
- **Yayın satırı kuralı:** "ARHAVAL YOUTUBE VE KICK'TE CANLI" satırı yalnızca maçı Arhaval yayınlıyorsa konur ve isimlerin hemen altında durur. Yayın yoksa satır hiç konmaz, başka hiçbir şey yer değiştirmez.
- Postlarda "Veri:" ya da kaynak satırı olmaz. Açıklanmamış sponsor adı geçmez.

## Maç sonucu + istatistik (onaylı, 30 Kasım 2026)

İki sayfalı carousel: **1. sayfa** maç fotoğrafı + skor paneli (logo · seri skoru · logo), turnuva şeridi, harita kutuları; **2. sayfa** iki takımın istatistik tablosu (K-D, ADR, KAST, SWING, RATING). Şablon `sablonlar/mac-sonucu.html`, veri `veri.sayfa` ile seçilir.

- **Veri elle girilmez.** Panelin "Maç Sonucu + İstatistik" bölümü arhaval.com'un biten maç listesini okur (`/api/gorsel/biten-maclar`, tahmin reposu; son 48 saat, tarayıcıdan). Skor, oynanan haritalar ve 10 oyuncunun istatistiği HLTV maç sayfasından gelir (scrape-match-details). Ekip yalnız kapak fotoğrafını yükler ve odağı ayarlar.
- **Logolar arhaval.com'dan.** Uç iki takımın da renkli logosunu verir (`takimlar[i].logoUrl`). Kural tahmin reposunda `src/lib/gorsel-logo.ts`: yalnız arhaval.com'un Supabase aynası; aynı takımın bütün aynalanmış kopyalarından EN İYİSİ (vektör > büyük raster), beyaz kutu için gündüz sürümü. Panel ikisini de tarayıcıda indirir (`gorselMacService.rakipLogosu`, izinli kaynaklar `GORSEL_LOGO_KAYNAKLARI`). Depoda takımın renkli logosu (`logoRenk`, ör. EF'in yüksek çözünürlüklü dosyası) varsa o öncelikli. Logo kaynağı küçükse şablon "logo kaynağı küçük" der ve dosya inmez. `primaryColor` uçta gelir ama şablona girmez: palet sabittir.
- **Logo zemine göre seçilir (2 Ara 2026).** Şablona her takım için renkli logo (`logo`) ve varsa depodaki beyaz tek renk logo (`logoBeyaz`; `GORSEL_TAKIMLAR`/`GORSEL_RAKIPLER` → `logo`) gider. Şablon her yerleşimde (1. sayfa beyaz kutu `--beyaz`, 2. sayfa koyu şerit `--gece`) WCAG kontrastını ölçer (`logoSec`). Ölçü: mürekkebin en güçlü onda birinin ulaştığı kontrast (90. yüzdelik); çok renkli logo ortalamaya indirgenmez (Liquid'in beyaz kısımları, Iberian Soul'un konturu, Sangal'ın boynuzları logoyu okutur). Renkli 3:1 altındaysa ve beyaz daha iyiyse beyaz kullanılır (FUT: 1. sayfa gece petrolü, 2. sayfa beyaz). Seçilen 2:1 altındaysa logo görünmez sayılır, dosya inmez (beyaz kutuda beyaz logo); 2–3 arası bilgi notu düşer. Takım bazında elle ayar yok. Testi: `pnpm check:gorsel-kontrast` (Chromium gerekir).
- **Engel (maç seçilemez):** istatistik ya da swing eksik, harita sayısı seri skoruyla tutmuyor. Panel sebebi kartta tek cümleyle yazar (`kilitCumlesi`). Logo eksikliği maçı kilitlemez: "Düzelt"ten o post için logo yüklenir.
- **Panel akışı:** "Maç sonucu" sekmesi, 3 adım: maçı seç (kartlar) → kapak fotoğrafı (sürükle-bırak; odak önizlemeye tıklanarak seçilir, `veri.odak`) → sayfalar yan yana, tek kontrol kutusu ("İndirmeden önce"), tek düğmeyle hepsi iner (1/n). Uyarılar ekibin diliyle (`src/lib/gorsel/uyari.ts`), ham metin "Ayrıntı" altında.
- **Düzelt:** turnuva, aşama ve iki takım adı yalnız o post için değişir (`MacSonucuDuzeltme`; maç değişince sıfırlanır). Yazım kuralı düzeltmeye de uygulanır (İngilizce büyük harf, SINGAPUR; aşama Türkçe büyük harf).
- **Takıma kayıtlı logo:** Düzelt'ten yüklenen logo takıma KALICI kaydedilir (panelin Supabase'i: tablo `gorsel_takim_logolari`, özel kutu `gorsel-logolar`; uç `/api/gorsel/takim-logo`, `visual-studio` yetkisi). Aynı takımın sonraki maçlarında kendiliğinden gelir; "Kaydı sil" ile arhaval.com logosuna dönülür. Öncelik: o posta yüklenen (kayıt başarısızsa) > takıma kayıtlı > depodaki `logoRenk` > arhaval.com. arhaval.com'a yazılmaz (orada logo koyu site için seçiliyor, beyaza çevirme ayarı var). Anahtar takım adının harf-rakam hâli (`takimAnahtari`).
- **Renkler:** kum zemin + A deseni (`ortak/zemin/kum-post*.png`), beyaz logo/harita kutuları ve tablo satırları, dolu petrol skor kutusu, gece petrolü şeritler. Logolar takımların kendi RENKLİ logosudur (beyaz kutuda). Rating 1.05 üstü yeşil, 0.95 altı kırmızı; swing artı yeşil, eksi kırmızı.
- **Yazım:** takım ve turnuva adları İngilizce büyük harf (noktasız I, `turnuvaAdi`), aşama Türkçe büyük harf + `· BO3`. Sayılar HLTV yazımıyla (ADR `115.0`, KAST `87.1%`, swing `+7.66%`, rating `1.83`). Oyuncular rating'e göre çoktan aza. Bayraklar yuvarlak: `ortak/bayraklar/yuvarlak/` (flag-icons 1x1, MIT).
- **Hiza ölçülerek yapılır.** Sunucu sayfayı çizer, her öğenin gerçek mürekkep sınırını ekran görüntüsünde ölçer, kurala göre düzeltir ve yeniden çizer; hata 0,25 px altına inene dek (`src/lib/gorsel/hiza.ts`). Kurallar: A logosu ve TitanSeat içerik kenarıyla (60 px) aynı çizgide; seri skorunda tire iki rakama eşit uzaklıkta, grup kutunun ortasında; sayı sütunlarında değerler ortak sağ çizgide ve blok sütunun ortasında (iki tabloda aynı çizgi); K-D'de tire her satırda aynı noktada; takım adları aynı x'ten; yarım piksel kenar yok. Panel önizlemesi hizadan önceki hâldir, inen dosya hizalıdır.
- **Fotoğraf** kaynağından büyük gösterilmez (en az 1080×858); HLTV filigranı kadrajda kalır (odak ayarı).

Komut satırından: `pnpm gorsel mac-sonucu --mac biten.json --foto kapak.jpg [--takim-logo takim.png] [--rakip-logo rakip.png] --odak 0,0.35`. Logo verilmezse panelle aynı kaynak kullanılır (depodaki `logoRenk`, yoksa maçtaki `logoUrl` indirilir). Dönüşüm testi: `pnpm check:gorsel-sonuc`.

## Kapanış sayfası (carousel'ın son sayfası, 30 Kasım 2026 taslağı)

`sablonlar/kapanis.html`: Arhaval A, "HABER · CANLI YAYIN · HİKAYE", "TAKİP ETMEYİ UNUTMAYIN!", aktif platformlar (YouTube, Kick, X, Instagram; Simple Icons, CC0), ARHAVAL.COM düğmesi, TitanSeat. Petrol zemin (`ortak/zemin/post*.png`). Veri okumaz; yalnız carousel'larda kullanılır, tek görsellik postlarda değil.

- Maç sonucu carousel'ının 3. sayfasıdır: panel üç sayfayı yan yana gösterir, tek düğmeyle üçü birden iner (`3-Kapanis` dosya adıyla). CLI da üç dosya yazar.
- Denetim: yazı sığması ve raster görselin (TitanSeat, 396×104) kaynağından büyük gösterilmemesi (HD dahil). Uyarı varsa dosya inmez.
- Platform değişirse ikon ve sıra yalnız bu dosyada değişir.

## Yeni takım eklemek

1. Takımın resmi fotoğrafları önce Arhaval fotoğraf havuzuna girer: kimlik doğrulanır, kadraj üretilir.
2. Maç sonucu carousel'ı takımın renkli logosunu arhaval.com'dan alır. Oradaki logo küçük kalırsa yüksek çözünürlüklü renkli logo `takimlar/<takim>/logo-renk.png` olarak eklenir ve `logoRenk` alanına yazılır (öncelikli kullanılır).
3. 1,4 kat kadrajlar (`sablon_foto.py 2.8`, 1120×1168) `takimlar/<takim>/oyuncular/` altına konur. Beyaz logo `takimlar/<takim>/logo.png` olarak eklenir. Yalnız HLTV fotoğrafı varsa (800×834, 2x) post ve hikâye çıkar ama HD çıkmaz; takımda `hdFoto: false` yazılır, panel HD düğmesini kapatır.
3. Takım `src/constants/gorsel.ts` içindeki `GORSEL_TAKIMLAR` listesine eklenir. `eslesme` alanına arhaval.com'daki adı yazılır (küçük harf, yalnız harf ve rakam: "Aurora Gaming" → `auroragaming`); maç listesi takımı bununla tanır. Oyuncular soldan sağa yazılır, ortadaki (3.) en önde durur. Yalnız logosu olan rakipler `GORSEL_RAKIPLER` listesine girer. Listede olmayan rakibin logosu arhaval.com'dan indirilir ya da formdan yüklenir.
4. Kadro değişince fotoğraflar ve liste birlikte güncellenir. Maç listesi HLTV kadrosu ile buradakini karşılaştırır, uyuşmazlığı not olarak gösterir.

Hazır takımlar (Kasım 2026): BBL Esports, Eternal Fire (HLTV fotoğrafları, HD yok), Aurora (16.07.2026 çekimi). Sangal, Fire Flux ve FUT'un fotoğrafları yok; maçları listede görünür ama post hazırlanamaz. FUT'ta SunPayus'un HLTV fotoğrafı hâlâ G2 formalı.

Dosya adlarında yalnızca küçük harf, rakam ve `-` kullanılır. Doğrulama şeması (`src/lib/validations/gorsel.ts`) başka yolları kabul etmez.

## Yeni şablon eklemek

1. `sablonlar/<ad>.html` yazılır. Veri `window.GORSEL_VERI` ya da `postMessage` ile gelir. Çizim bitince `window.CHECK = { uyarilar }` ve `document.title = 'ready'` ayarlanır. `mac-gunu.html` örnek alınır.
2. Şablon `GORSEL_SABLONLAR` listesine, veri şeması `src/lib/validations/gorsel.ts` dosyasına eklenir.
3. `pnpm gorsel` ile çizilip onaylı tasarımla karşılaştırılır.

## Maç sonucu kilidi: ya onaylanan görselin aynısı ya hiç (3 Ara 2026)

- **Veri kilidi:** harita sayısı = seri skoru toplamı, her takımda 5 oyuncu, oynanan haritaların raunt
  toplamı R için her oyuncunun KAST × R / 100 değeri tam sayıya ±0.06 yakın. Tutmazsa "istatistik seri
  toplamı değil (tek harita?)": kart kilitli, dönüşüm reddeder, şablon da uyarır (`lib/gorsel/mac-sonucu.ts`
  `veriEngelleri`; tahmin biten-maclar ucunda aynı kural).
- **Font:** `document.fonts.load` boş dönerse ya da font dosyası açılmazsa uyarı. ANT/ARV/AS karakter listesi
  fontTools ile şablona gömülü (`python scripts/gorsel-font-karakter.py`, font değişince yeniden çalıştır);
  fontta olmayan karakter (ör. Kiril) uyarıdır.
- **Dış kaynak:** şablon kendi kökü ve `data:` dışında bir şey yüklerse uyarı (sunucu isteği zaten keser).
- **Kapalı hata:** çizim hatası, zaman aşımı ya da tek uyarı → dosya yok. Logo kütüphanesi okunamazsa panel
  ve `pnpm gorsel` başka logoyla devam etmez.
- **Altın görseller:** `scripts/fixtures/altin/` — Aurora–1win, FUT–MOUZ, EF–FlyQuest (sabit veri, foto,
  logo) + kapanış, HD. `pnpm check:gorsel-altin` yeniden çizip ham piksel karşılaştırır; tek piksel fark
  kırmızı. Referans güncelleme: `pnpm gorsel:altin-guncelle -- --onay`, YALNIZ kullanıcı onayıyla.
- **Sürüm kilidi:** playwright-core 1.65.1 (Chromium build 1255, `pnpm gorsel:tarayici`), sharp 0.35.5,
  @sparticuz/chromium 153.0.0 sabit. Altın görseller kaydedildikleri tarayıcı/sharp/platformla bağlı
  (`altin/surum.json`); sürüm değişirse test kırmızı. Testlerde `PLAYWRIGHT_CHROMIUM_PATH` VERİLMEZ.
- Görsel PR'ından önce: `pnpm check:gorsel` (hepsi).

## İstatistik başlığı ve logo renk kuralı (3 Ara 2026)

- 2. sayfa başlığı: petrol kutu (96 px) içinde [A logosu] [skor 64 px AS italik, ":" yarı saydam] [B logosu];
  logolar `LOGO_BASLIK {mur:6200,w:150,h:70}` ile aynı görsel ağırlığa gelir. Takım şeritlerinde seri skoru yok.
  Hiza (`lib/gorsel/hiza.ts`): logo–skor–logo bloğu kutunun tam ortasında, logoların ve skorun ortası aynı y'de.
- Logo seçimi RENK FARKIYLA (CIELAB ΔE, mürekkebin 90. yüzdeliği): ΔE ≥ 40 ve parlaklık oranı ≥ 1.25:1 ise renkli
  kalır; değilse açık zeminde koyu, koyu zeminde beyaz tek renk. ΔE 40–60 bilgi notu. Üç zemin: beyaz kutu, gece
  şerit, petrol başlık. Örnek: petrolde Aurora (ΔE 38) beyaz, MOUZ (117) kırmızı; beyaz kutuda Aurora (49) renkli.

## Haber postu (kilitli şablon, 8 Ara 2026)

`sablonlar/haber.html`, panelde "Haber" kartı. Boyut 1080×1440 (3:4); önemli her şey 4:5 güvenli alanda (y 45–1395).

| Öğe | Kural |
|---|---|
| Zemin | Karbon #0C0E11–#1A1F25, üstünde petrol kontur dokusu (`ortak/doku/kontur-p.svg`) %16 |
| Fotoğraf | Haberin kendi karesi, tam genişlik, üstten 1120 px; 790 px'ten siyaha erir; üstünde öğe yok. HLTV filigranı yarım kalırsa dosya yok; bahis sponsoru ve yarım yüz gözle (bilgi notu) |
| Başlık şeridi | Üstten 1000 px, 140 px, #0E8F9C, sağ ucu 44 px eğik kesik |
| A sekmesi | Şeridin solunda 140 px koyu (#0C0E11) eğik sekme, beyaz Arhaval A'sı; postta tek logo |
| Başlık | Anton, beyaz, −9° eğik, tek satır; 92 px'ten 52 px'e kadar küçülür, yine sığmazsa dosya yok |
| Açıklama | Archivo 500, 37 px, beyaz, en çok 2 satır (aşarsa dosya yok), tarih yok |
| Sponsor | TitanSeat beyaz, altta ortada, 250×72 koyu kutu + 2 px #0E8F9C çerçeve, alttan 70 px |
| Son işlem | 2x çizim → 1080 küçültme → gren (`GORSEL_SABLONLAR.haber.gren`, sabit tohum: aynı veri aynı dosya) |

Test: `pnpm check:gorsel-haber` (`-- --kaydet <klasör>` örnek postu yazar).

## Karne (`sablonlar/karne.html`, 25 Aralık 2026)

X Masası "Özel içerik" serisinin görseli; yalnız oradan indirilir, 1080×1440 tek PNG. Haber postunun dili.

- Üç tür: `oyuncu` ve `takim` (dev sayı, isim şeridi, 3 kutu), `liste` (5 satır).
- Sayıları `src/lib/x-series.ts` hesaplar; şablon yazıldığı gibi basar.
- Oyuncu fotoğrafı yok: formalarda bahis sponsoru var, postta görünmesi yasak.
- Sığmayan yazı en küçük boyda da taşıyorsa denetim listesine düşer, dosya inmez.
