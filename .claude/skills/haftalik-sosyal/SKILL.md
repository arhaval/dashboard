---
name: haftalik-sosyal
description: Arhaval'ın bütün sosyal medya hesaplarının haftalık istatistiklerini çeker ve panele yazar. YouTube/Instagram/Twitch/Kick takipçisi API'den, TikTok, X ve Twitch/Kick izleyici verileri kullanıcının oturumu açık Chrome'undan okunur. "haftalık çek", "haftalık statları al", "sosyal medya haftalığı", "haftalık çekim" gibi isteklerde kullan.
---

# Haftalık sosyal medya çekimi

Panel her sabah geçen haftanın API verisini kendisi yazar (`/api/cron/social-sync`). Bu skill yalnızca **tarayıcı isteyen** kısmı yapar ve haftayı tamamlar. Tanımlar (hangi platformda hangi metrik, kaynağı ne): `src/lib/social-weekly.ts`. Veri `social_weekly_metrics` tablosuna, Pazartesi–Pazar haftası olarak yazılır.

Hafta = **tamamlanmış son hafta** (Pazartesi 00:00 – Pazar 23:59, Türkiye). Kullanıcı başka hafta istemedikçe varsayılan budur.

## 1. Durum

```bash
pnpm haftalik durum
```

Hangi haftanın çekildiğini ve neyin eksik olduğunu gösterir. `EKSİK (api)` varsa önce `pnpm haftalik api` çalıştır; hâlâ eksikse entegrasyon sorunudur, kullanıcıya söyle, elle doldurma.

YouTube'un `ENV_MISSING` hatası yerelde normaldir: OAuth anahtarları (`YOUTUBE_OAUTH_CLIENT_*`) yalnız Vercel'de. YouTube'u sunucunun sabah cron'u yazar; yerelde eksik görünmesi tarayıcı adımını engellemez. `NOT_CONNECTED` ya da `REFRESH_REJECTED` ise bağlantı gerçekten düşmüştür: panelden YouTube'u yeniden bağlamak gerekir.

## 2. Tarayıcıdan okunacaklar

Claude in Chrome kullan (kullanıcının gerçek Chrome'u, oturumları açık). Her sayfada tarih aralığını **haftaya tam eşitle** (özel aralık: Pazartesi → Pazar). Sayfa özel aralık vermiyorsa ve bugün Pazartesi ise "Son 7 gün" aynı haftadır; değilse en yakın aralığı al ve `--not` ile hangi aralık olduğunu yaz.

Okurken yalnız ekranda yazan sayıyı al; tahmin etme, yuvarlama. "12,4B / 12.4K" gibi kısaltılmış sayı görürsen üstüne gelip tam değeri ara; tam değer yoksa kısaltmayı sayıya çevir ve `--not` ile belirt. Okuyamadığın alanı boş bırak.

| Platform | Sayfa | Alınacaklar (`--degerler` anahtarları) |
|---|---|---|
| TikTok | `https://www.tiktok.com/tiktokstudio/analytics` (Genel bakış) | `views` video izlenme, `likes`, `comments`, `shares`, `profile_views` (varsa), `followers_total` (Takipçiler sekmesi, toplam) |
| X | `https://x.com/i/account_analytics` | `impressions`, `engagements`, `likes`, `replies`, `reposts`, `profile_visits`, `followers_total` (profil sayfasındaki toplam takipçi) |
| Twitch | `https://dashboard.twitch.tv/u/arhavalcom/analytics/channel-analytics` | `stream_count` (yayın sayısı), `stream_minutes` (yayın süresi, saat ise ×60), `avg_viewers`, `peak_viewers` (en yüksek izleyici), `live_views`, `unique_viewers`, `unique_chatters` |
| Kick | `https://dashboard.kick.com/analytics/streams?start-date=<Pzt>&end-date=<Paz>&filter=all` | `stream_count` (5 dakikadan kısa denemeler sayılmaz), `stream_minutes` (listedeki sürelerin toplamı), `avg_viewers` (her yayının Ortalama CCV'si, yayın süresiyle ağırlıklı; Özet'teki düz ortalama 10 saniyelik denemelerle düşer, kullanılmaz), `peak_viewers` (Özet'teki En Yüksek CCV), `live_views` (varsa) |

Notlar:
- Twitch şimdilik kullanılmıyor (`PAUSED_PLATFORMS`, `src/lib/social-weekly.ts`): tarayıcı adımında atlanır, `durum` onu eksik saymaz.
- X Analytics açılmazsa (hesap türü desteklemiyor olabilir) yalnız profildeki `followers_total`'ı yaz ve `--not "X Analytics erişilemedi"` ekle.
- O hafta Twitch/Kick'te hiç yayın yoksa `stream_count: 0, stream_minutes: 0, avg_viewers: 0, peak_viewers: 0` yaz; bu da bir veridir.
- Kick süreleri "6s 36d 51sn" (saat, dakika, saniye) ya da "1 sa 7d 15sn" biçimindedir; `sn` saniyedir, saat değil.
- Bir sayfa giriş istiyorsa kullanıcıdan o sekmede giriş yapmasını iste; şifre girme.

## 3. Yaz

Platform başına bir komut. Yazma birleştirir; verilmeyen alanlar korunur, yanlış yazılan alan doğrusuyla yeniden yazılarak düzeltilir.

```bash
pnpm haftalik yaz --platform TIKTOK --degerler '{"views":48210,"likes":2104,"comments":96,"shares":41,"followers_total":1180}'
pnpm haftalik yaz --platform X --degerler '{"impressions":182000,"likes":2400,"followers_total":6490}' --not "X Analytics: 24–30 Kas"
```

Bilinmeyen anahtar, negatif ya da ondalık sayı reddedilir; hata mesajı geçerli anahtarları listeler.

## 4. Kapat

```bash
pnpm haftalik durum
```

Kullanıcıya kısa bir özet ver:
- Hangi hafta, hangi platformlar tamamlandı, eksik kalan varsa nedeni.
- Takipçi değişimi: önceki haftanın satırı varsa (`pnpm haftalik durum --hafta <önceki Pazartesi>`) platform başına fark.
- Göze çarpan tek bir şey (en çok büyüyen ya da düşen metrik). Uzun analiz yapma; istenirse ayrıca yapılır.

Hafta tamamlanınca panelin sabah bildirimi kendiliğinden susar.
