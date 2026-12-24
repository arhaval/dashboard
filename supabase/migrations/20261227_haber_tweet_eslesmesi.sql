-- Haber ↔ atılan tweet bağı.
--
-- "Gireceğim" denilen haberin tweet'i atıldı mı, tuttu mu bilinmiyordu. Bağ
-- tweet'te durur: bir haberden birden çok tweet çıkabilir, bir tweet tek
-- habere aittir. Her gece tweet'ler gelince panel kendisi doldurur.
--
-- news_match: 'draft'    Grok'un hazır metniyle atılmış
--             'story'    aynı haber, kendi sözümüzle
--             'manual'   elle bağlandı
--             'rejected' elle koparıldı; otomatik eşleşme bir daha bağlamaz
--
-- Additive: yalnız yeni sütun, mevcut satırlar NULL.

ALTER TABLE x_posts ADD COLUMN IF NOT EXISTS news_id UUID REFERENCES ideas(id) ON DELETE SET NULL;
ALTER TABLE x_posts ADD COLUMN IF NOT EXISTS news_match TEXT;

ALTER TABLE x_posts DROP CONSTRAINT IF EXISTS x_posts_news_match_gecerli;
ALTER TABLE x_posts ADD CONSTRAINT x_posts_news_match_gecerli
  CHECK (news_match IS NULL OR news_match IN ('draft', 'story', 'manual', 'rejected'));

CREATE INDEX IF NOT EXISTS idx_x_posts_news ON x_posts (news_id) WHERE news_id IS NOT NULL;

-- API yeni ilişkiyi hemen görsün.
NOTIFY pgrst, 'reload schema';
