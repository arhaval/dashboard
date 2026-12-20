-- Haber kararı: "bunu gireceğiz" / "bunu geçiyoruz".
--
-- Grok saat başı haber düşürüyor. Karar verilmemiş haber ile geçilmiş haber
-- aynı listede duruyordu; hangi haberi neden es geçtiğimizi bir hafta sonra
-- kimse hatırlamıyor. Bu alanlar o kararı kaydeder — asıl değeri sonradan
-- bakmakta: "nelerden kaçtık, neleri girdik".
--
-- Neden status kullanılmadı: ideas.status'ta APPROVED, fikri İçerik Panosu'na
-- KART olarak aktarıyor (idea.service.approve). "Gireceğim" demek henüz kart
-- açmak değil; her haber için kart açılsa pano birkaç günde dolardı. Karar
-- hafif bir işaret, üretim adımı değil.
--
-- Additive: yalnız yeni sütun; mevcut satırlar NULL = henüz karar verilmedi.

ALTER TABLE ideas ADD COLUMN IF NOT EXISTS news_decision TEXT;
ALTER TABLE ideas ADD COLUMN IF NOT EXISTS news_decided_at TIMESTAMPTZ;
ALTER TABLE ideas ADD COLUMN IF NOT EXISTS news_decided_by UUID REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE ideas DROP CONSTRAINT IF EXISTS ideas_news_decision_gecerli;
ALTER TABLE ideas ADD CONSTRAINT ideas_news_decision_gecerli
  CHECK (news_decision IS NULL OR news_decision IN ('take', 'skip'));

-- Masa her açılışta "bekleyen / girilecek / geçtik" diye sayıyor.
CREATE INDEX IF NOT EXISTS idx_ideas_news_decision
  ON ideas (news_decision, created_at DESC)
  WHERE source IS NOT NULL;
