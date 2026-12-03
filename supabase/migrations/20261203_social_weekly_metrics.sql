-- Haftalık sosyal medya metrikleri (Pazartesi–Pazar, Türkiye saati).
--
-- Aylık tablo (social_monthly_metrics) ay sonunda tek fotoğraf veriyor; büyüme
-- ve dönüşüm ancak haftalık bakılınca görünüyor. Kaynak iki yerden gelir:
--   api       — sunucu her gün yazar (YouTube, Instagram, Twitch/Kick takipçi)
--   tarayici  — haftada bir Claude, oturumu açık Chrome'dan okur
--               (TikTok Studio, X Analytics, Twitch/Kick izleyici panelleri)
-- Platform farkları için metrikler JSONB (anahtar listesi: src/lib/social-weekly.ts).
--
-- Additive: yeni tablo; mevcut tablolara dokunulmaz.
-- Canlıya 30 Kas 2026'da SQL Editor'dan uygulandı.

CREATE TABLE IF NOT EXISTS social_weekly_metrics (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  week_start    DATE NOT NULL,
  platform      TEXT NOT NULL CHECK (platform IN ('TWITCH', 'YOUTUBE', 'INSTAGRAM', 'X', 'KICK', 'TIKTOK')),
  metrics       JSONB NOT NULL DEFAULT '{}',
  -- Her metriğin kaynağı: {"views": "api", "followers_total": "tarayici"}
  sources       JSONB NOT NULL DEFAULT '{}',
  notes         TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (week_start, platform),
  -- Hafta her zaman Pazartesi başlar.
  CHECK (EXTRACT(ISODOW FROM week_start) = 1)
);

CREATE INDEX IF NOT EXISTS idx_social_weekly_metrics_week ON social_weekly_metrics (week_start DESC);

ALTER TABLE social_weekly_metrics ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins full access to social_weekly_metrics" ON social_weekly_metrics;
CREATE POLICY "Admins full access to social_weekly_metrics" ON social_weekly_metrics
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'ADMIN')
  );
