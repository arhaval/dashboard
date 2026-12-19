-- Tweet bazında X ölçümü (Grok her gece yazar).
--
-- social_weekly_metrics / social_monthly_metrics hesabın TOPLAMINI tutuyor:
-- "bu hafta 73.882 görüntülenme aldık". Toplamdan "hangi tweet tuttu" çıkmaz.
-- "Bugün kaç tweet attık", "ne tarz tweet çalışıyor" ve aylık rapor — dördü de
-- tweet başına satır ister. Bu tablo o satırları tutar.
--
-- Toplamlar bu tablodan TÜRETİLMEZ: X'in kendi haftalık rakamı silinen
-- tweet'leri ve erişemediğimiz gösterimleri de sayıyor, buradan toplayınca
-- tutmuyor. Haftalık/aylık tablo toplamın doğrusu, bu tablo analizin kaynağı.
--
-- Alan listesi Grok'un gerçekten verebildiğine göre belirlendi (2026-12-20):
-- link_clicks ve profile_clicks X'in genel API'sinde YOK, yalnız X Analytics
-- panelinde var. Sütunları şimdiden açıldı ki ileride elle ya da başka bir
-- kaynaktan doldurulabilsin; Grok null gönderir, null mevcut değeri ezmez.
--
-- Additive: yeni tablo; mevcut tablolara dokunulmaz.

CREATE TABLE IF NOT EXISTS x_posts (
  -- X'in kendi kimliği; mükerrer kaydı veritabanı reddetsin diye birincil anahtar.
  tweet_id       TEXT PRIMARY KEY,
  tweet_url      TEXT NOT NULL,
  -- 280 karakteri aşan tweet'lerde tam metin.
  text           TEXT NOT NULL,
  posted_at      TIMESTAMPTZ NOT NULL,

  impressions    INTEGER,
  likes          INTEGER,
  replies        INTEGER,
  reposts        INTEGER,
  quotes         INTEGER,
  bookmarks      INTEGER,

  -- X genel API'sinde yok; ileride elle/başka kaynaktan dolabilsin diye duruyor.
  link_clicks    INTEGER,
  profile_clicks INTEGER,

  -- Retweet'ler hariç tutuluyor; kendi ürettiğimiz üç tür.
  post_type      TEXT NOT NULL CHECK (post_type IN ('normal', 'reply', 'quote')),
  -- Kendi tweet'ine yanıt (aynı conversation_id).
  is_thread      BOOLEAN NOT NULL DEFAULT FALSE,
  has_media      BOOLEAN NOT NULL DEFAULT FALSE,
  -- Alıntılanan tweet'in değil, kendi medyası.
  media_type     TEXT NOT NULL DEFAULT 'none'
                 CHECK (media_type IN ('none', 'photo', 'video', 'animated_gif')),

  -- Satırı kim yazdı: 'grok' dış akış. Elle girilen satır ileride boş kalır.
  source         TEXT,

  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Sayaç negatif olamaz: bozuk gönderim sessizce kaydedilmesin.
ALTER TABLE x_posts DROP CONSTRAINT IF EXISTS x_posts_sayaclar_negatif_olamaz;
ALTER TABLE x_posts ADD CONSTRAINT x_posts_sayaclar_negatif_olamaz CHECK (
  COALESCE(impressions, 0) >= 0 AND COALESCE(likes, 0) >= 0 AND
  COALESCE(replies, 0) >= 0 AND COALESCE(reposts, 0) >= 0 AND
  COALESCE(quotes, 0) >= 0 AND COALESCE(bookmarks, 0) >= 0 AND
  COALESCE(link_clicks, 0) >= 0 AND COALESCE(profile_clicks, 0) >= 0
);

-- Her sorgu tarihe göre: "bugün", "bu hafta", "son 90 gün".
CREATE INDEX IF NOT EXISTS idx_x_posts_posted_at ON x_posts (posted_at DESC);
-- "Ne tarz tweet tutuyor" hesabı türe göre grupluyor.
CREATE INDEX IF NOT EXISTS idx_x_posts_type ON x_posts (post_type, posted_at DESC);

ALTER TABLE x_posts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins full access to x_posts" ON x_posts;
CREATE POLICY "Admins full access to x_posts" ON x_posts
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'ADMIN')
  );
